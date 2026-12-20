-- Grupos en tarjetas: Descubre → Grupos funciona como Personas (sí / no).
-- · «No» descarta el grupo: no vuelve a salir. Volver a ver los descartados
--   es parte del Pase del Camino (Premium).
-- · «Sí» pide plaza; decide solo quien organiza (no hace falta «like» mutuo).
-- · Filtros (solo mi ruta, a pie / en bici) y orden: primero tu ruta y tus
--   fechas. Sin límite práctico: la app vuelve a pedir cuando se acaban.
-- · Como mucho 10 solicitudes de plaza al día (aunque se retiren), para que
--   nadie inunde a los organizadores.

-- Grupos que cada persona ha descartado. Nadie los lee directamente.
create table public.grupos_descartados (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  grupo_id   bigint not null references public.grupos (id) on delete cascade,
  creado_en  timestamptz not null default now(),
  primary key (usuario_id, grupo_id)
);
create index grupos_descartados_grupo on public.grupos_descartados (grupo_id);
alter table public.grupos_descartados enable row level security;
revoke all on public.grupos_descartados from public, anon, authenticated;

-- Registro mínimo de solicitudes de plaza (solo la hora) para el límite diario.
-- Se guarda aparte porque retirar una solicitud borra su fila del grupo.
create table public.solicitudes_grupo_hechas (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  creado_en  timestamptz not null default now()
);
create index solicitudes_grupo_hechas_usuario on public.solicitudes_grupo_hechas (usuario_id, creado_en);
alter table public.solicitudes_grupo_hechas enable row level security;
revoke all on public.solicitudes_grupo_hechas from public, anon, authenticated;

-- «No» a un grupo. Si el grupo no existe no pasa nada (y no se dice nada).
create or replace function public.descartar_grupo(p_grupo bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null or not exists (select 1 from public.perfiles where id = yo) then
    raise exception 'Completa tu perfil primero' using errcode = 'insufficient_privilege';
  end if;
  insert into public.grupos_descartados (usuario_id, grupo_id)
  select yo, g.id from public.grupos g where g.id = p_grupo
  on conflict do nothing;
end;
$$;
revoke all on function public.descartar_grupo(bigint) from public, anon;
grant execute on function public.descartar_grupo(bigint) to authenticated;

-- Vuelven todos los grupos descartados (Premium). Devuelve cuántos.
create or replace function public.recuperar_grupos_descartados()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  n int;
begin
  if yo is null or not exists (select 1 from public.perfiles where id = yo) then
    raise exception 'Completa tu perfil primero' using errcode = 'insufficient_privilege';
  end if;
  if not public.tiene_premium(yo) then
    raise exception 'Volver a ver los grupos que descartaste es parte del Pase del Camino.' using errcode = 'P0001';
  end if;
  with borrados as (
    delete from public.grupos_descartados where usuario_id = yo returning 1
  )
  select count(*)::int into n from borrados;
  return n;
end;
$$;
revoke all on function public.recuperar_grupos_descartados() from public, anon;
grant execute on function public.recuperar_grupos_descartados() to authenticated;

-- Búsqueda de grupos, ahora con filtros y sin los descartados. Los nombres de
-- parámetro se mantienen: las versiones anteriores de la app siguen
-- funcionando (llaman solo con p_limite).
drop function if exists public.descubrir_grupos(int);

create or replace function public.descubrir_grupos(
  p_limite       int     default 50,
  p_solo_mi_ruta boolean default false,
  p_modo         text    default null
)
returns table (
  id                   bigint,
  nombre               text,
  descripcion          text,
  modo                 text,
  ritmo                text,
  ruta_id              text,
  semana_inicio        date,
  plazas               int,
  ocupadas             int,
  semanas_coincidencia int,
  puntuacion           int
)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles where id = (select auth.uid())
  ), candidatos as (
    select g.*,
      (select count(*) from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro')::int as n,
      public.semanas_coincidencia(yo.fecha_inicio, yo.dias, g.fecha_inicio, g.dias) as coincide,
      (g.ritmo = yo.ritmo) as mismo_ritmo,
      (g.modo = yo.modo) as mismo_modo,
      (g.ruta_id = yo.ruta_id) as misma_ruta
    from public.grupos g, yo
    where public.puede_participar(yo.id)
      and public.grupo_vigente(g)
      and public.puede_participar(g.creador_id)
      and (not coalesce(p_solo_mi_ruta, false) or g.ruta_id = yo.ruta_id)
      and (p_modo is null or g.modo = p_modo)
      -- Ni los míos, ni los que ya pedí, ni donde me rechazaron, ni los descartados.
      and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = yo.id)
      and not exists (select 1 from public.grupos_descartados d where d.grupo_id = g.id and d.usuario_id = yo.id)
      and not public.bloqueo_en_grupo(g.id, yo.id)
  )
  select c.id, c.nombre, c.descripcion, c.modo, c.ritmo, c.ruta_id,
    date_trunc('week', c.fecha_inicio)::date, c.plazas::int, c.n, c.coincide,
    least(99, 10 + least(c.coincide, 4) * 12
      + case when c.mismo_ritmo then 20 else 0 end
      + case when c.mismo_modo then 21 else 0 end)::int as puntuacion
  from candidatos c
  where c.n < c.plazas
  -- Primero tu ruta y tus fechas; luego por afinidad; los más nuevos antes.
  order by c.misma_ruta desc, (c.coincide > 0) desc, puntuacion desc, c.creado_en desc, c.id desc
  limit least(greatest(coalesce(p_limite, 50), 1), 50);
$$;
revoke all on function public.descubrir_grupos(int, boolean, text) from public, anon;
grant execute on function public.descubrir_grupos(int, boolean, text) to authenticated;

-- Pedir plaza: igual que antes, más el límite de 10 al día.
create or replace function public.solicitar_unirse(p_grupo bigint, p_presentacion text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
  actual text;
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil y hazlo visible para unirte a grupos' using errcode = 'insufficient_privilege';
  end if;
  if char_length(coalesce(p_presentacion, '')) > 280 then
    raise exception 'La presentación puede tener como mucho 280 caracteres.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('solicitudes:' || yo::text));
  perform public.bloquear_grupo(p_grupo);
  select * into g from public.grupos where id = p_grupo;
  select estado into actual from public.grupo_miembros where grupo_id = p_grupo and usuario_id = yo;
  if actual in ('pendiente', 'miembro') then
    return;  -- ya está hecho
  end if;
  -- Mismo error para "no existe", "bloqueo" o "rechazado": no se puede
  -- deducir nada de quién está dentro. La ruta no limita (quien organiza decide).
  if g.id is null or actual = 'rechazado' or not public.grupo_vigente(g)
     or not public.puede_participar(g.creador_id)
     or public.bloqueo_en_grupo(p_grupo, yo) then
    raise exception 'Ese grupo ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.grupo_miembros where grupo_id = p_grupo and estado = 'miembro') >= g.plazas then
    raise exception 'El grupo está completo.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.grupo_miembros where usuario_id = yo and estado = 'pendiente') >= 10 then
    raise exception 'Tienes muchas solicitudes pendientes. Espera a que te respondan.' using errcode = 'P0001';
  end if;
  delete from public.solicitudes_grupo_hechas where usuario_id = yo and creado_en < now() - interval '2 days';
  if (select count(*) from public.solicitudes_grupo_hechas
      where usuario_id = yo and creado_en > now() - interval '1 day') >= 10 then
    raise exception 'Has pedido plaza en muchos grupos hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
  end if;
  insert into public.solicitudes_grupo_hechas (usuario_id) values (yo);
  insert into public.grupo_miembros (grupo_id, usuario_id, estado, presentacion)
  values (p_grupo, yo, 'pendiente', btrim(coalesce(p_presentacion, '')));
end;
$$;
revoke all on function public.solicitar_unirse(bigint, text) from public, anon;
grant execute on function public.solicitar_unirse(bigint, text) to authenticated;
