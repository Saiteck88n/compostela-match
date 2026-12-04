-- =============================================================================
-- Invitar al grupo con un enlace (familia, amigos)
--   * Quien organiza crea un enlace; quien lo abre (con sesión y perfil
--     completo) entra directamente como miembro, sin esperar a que le acepten.
--   * El código es aleatorio (2 UUID v4, ~244 bits) y caduca a los 7 días. Solo
--     se guarda su huella (sha256): ni la base de datos permite recuperarlo.
--     Crear uno nuevo anula el anterior; también se puede anular sin más.
--   * Mismas reglas que pedir plaza: grupo vigente, plazas libres, sin
--     bloqueos con nadie de dentro (ni «solo mujeres»), sin volver si te
--     rechazaron o te sacaron. Los errores no dicen por qué (no revelan nada).
-- =============================================================================

create table public.grupo_invitaciones (
  grupo_id   bigint primary key references public.grupos (id) on delete cascade,
  -- Si el grupo cambia de organizador, el enlace del anterior deja de valer.
  creado_por uuid not null,
  huella     bytea not null unique,
  caduca_en timestamptz not null,
  creado_en timestamptz not null default now()
);
alter table public.grupo_invitaciones enable row level security;
revoke all on public.grupo_invitaciones from anon, authenticated;

create or replace function public.huella_invitacion(p_codigo text)
returns bytea
language sql
immutable
set search_path = ''
as $$
  select sha256(convert_to(coalesce(p_codigo, ''), 'UTF8'));
$$;
revoke all on function public.huella_invitacion(text) from public, anon, authenticated;

-- Quien organiza: crea (o renueva) el enlace. Devuelve el código, una sola vez.
create or replace function public.crear_invitacion_grupo(p_grupo bigint)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
  codigo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform public.bloquear_grupo(p_grupo);
  select * into g from public.grupos where id = p_grupo;
  if g.id is null or g.creador_id is distinct from yo or not public.puede_participar(yo)
     or not public.grupo_vigente(g) then
    raise exception 'Ese grupo ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  insert into public.grupo_invitaciones (grupo_id, creado_por, huella, caduca_en)
  values (p_grupo, yo, public.huella_invitacion(codigo), now() + interval '7 days')
  on conflict (grupo_id) do update
    set creado_por = excluded.creado_por, huella = excluded.huella, caduca_en = excluded.caduca_en, creado_en = now();
  return codigo;
end;
$$;
revoke all on function public.crear_invitacion_grupo(bigint) from public, anon;
grant execute on function public.crear_invitacion_grupo(bigint) to authenticated;

create or replace function public.anular_invitacion_grupo(p_grupo bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.grupo_invitaciones i
  using public.grupos g
  where i.grupo_id = p_grupo and g.id = p_grupo and g.creador_id = (select auth.uid());
$$;
revoke all on function public.anular_invitacion_grupo(bigint) from public, anon;
grant execute on function public.anular_invitacion_grupo(bigint) to authenticated;

-- ¿Hay enlace activo y hasta cuándo? (solo quien organiza; nunca el código).
create or replace function public.invitacion_grupo_activa(p_grupo bigint)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select i.caduca_en from public.grupo_invitaciones i
  join public.grupos g on g.id = i.grupo_id
  where i.grupo_id = p_grupo and g.creador_id = (select auth.uid()) and i.creado_por = g.creador_id
    and i.caduca_en > now();
$$;
revoke all on function public.invitacion_grupo_activa(bigint) from public, anon;
grant execute on function public.invitacion_grupo_activa(bigint) to authenticated;

-- Grupo de una invitación válida (para enseñar a qué te unes). Si no vale
-- (caducada, anulada, de otro organizador o no disponible para ti), no
-- devuelve nada. Si está lleno sí se ve (con las plazas), pero no deja entrar.
create or replace function public.grupo_por_invitacion(p_codigo text)
returns table (id bigint, nombre text, descripcion text, ruta_id text, fecha_inicio date, dias smallint,
               plazas smallint, ocupadas int, organiza text, ya_dentro boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.nombre, g.descripcion, g.ruta_id, g.fecha_inicio, g.dias, g.plazas,
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro'),
         (select p.usuario from public.perfiles p where p.id = g.creador_id),
         public.es_miembro(g.id, (select auth.uid()))
  from public.grupo_invitaciones i
  join public.grupos g on g.id = i.grupo_id
  where i.huella = public.huella_invitacion(p_codigo)
    and i.caduca_en > now()
    and i.creado_por = g.creador_id
    and public.puede_participar((select auth.uid()))
    and public.grupo_vigente(g)
    and public.puede_participar(g.creador_id)
    and not public.hay_bloqueo((select auth.uid()), g.creador_id)
    and not public.bloqueo_en_grupo(g.id, (select auth.uid()))
    and not exists (select 1 from public.grupo_miembros m
                    where m.grupo_id = g.id and m.usuario_id = (select auth.uid()) and m.estado = 'rechazado');
$$;
revoke all on function public.grupo_por_invitacion(text) from public, anon;
grant execute on function public.grupo_por_invitacion(text) to authenticated;

-- Entrar con el enlace. Devuelve el id del grupo.
create or replace function public.unirse_con_invitacion(p_codigo text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  v_grupo bigint;
  g public.grupos;
  actual text;
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil y hazlo visible para unirte a grupos' using errcode = 'insufficient_privilege';
  end if;
  select i.grupo_id into v_grupo from public.grupo_invitaciones i
  join public.grupos gr on gr.id = i.grupo_id
  where i.huella = public.huella_invitacion(p_codigo) and i.caduca_en > now() and i.creado_por = gr.creador_id;
  if v_grupo is null then
    raise exception 'Esta invitación ya no vale. Pide un enlace nuevo a quien organiza.' using errcode = 'insufficient_privilege';
  end if;
  perform public.bloquear_grupo(v_grupo);
  select * into g from public.grupos where id = v_grupo;
  select estado into actual from public.grupo_miembros where grupo_id = v_grupo and usuario_id = yo;
  if actual = 'miembro' then
    return v_grupo;
  end if;
  if g.id is null or actual = 'rechazado' or not public.grupo_vigente(g)
     or not public.puede_participar(g.creador_id)
     or public.hay_bloqueo(yo, g.creador_id)
     or public.bloqueo_en_grupo(v_grupo, yo) then
    raise exception 'Esta invitación ya no vale. Pide un enlace nuevo a quien organiza.' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.grupo_miembros where grupo_id = v_grupo and estado = 'miembro') >= g.plazas then
    raise exception 'El grupo está completo.' using errcode = 'P0001';
  end if;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado)
  values (v_grupo, yo, 'miembro')
  on conflict (grupo_id, usuario_id) do update set estado = 'miembro', creado_en = now();
  return v_grupo;
end;
$$;
revoke all on function public.unirse_con_invitacion(text) from public, anon;
grant execute on function public.unirse_con_invitacion(text) to authenticated;
