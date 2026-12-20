-- Chat a solas desde un grupo, siempre con el «sí» de las dos personas.
--
-- Desde la lista de integrantes se propone hablar a solas. Es un «caminar
-- juntos» como el de Descubre, pero la otra persona lo ve como solicitud
-- (con el nombre del grupo) y decide. Solo si acepta hay conexión y chat.
-- Si la ignora, quien propuso no se entera y no puede insistir.

alter table public.interacciones
  add column origen_grupo bigint references public.grupos (id) on delete set null;

-- Registro de propuestas para el límite diario. Aparte de interacciones,
-- que su dueño puede borrar: así borrar no reinicia el límite.
create table public.propuestas_chat (
  de_id     uuid not null references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index propuestas_chat_de on public.propuestas_chat (de_id, creado_en);
alter table public.propuestas_chat enable row level security;
revoke all on public.propuestas_chat from anon, authenticated;


/**
 * Una solicitud de chat sigue en pie mientras el grupo esté vigente, las dos
 * personas sigan en él, se puedan ver y no tenga más de 30 días.
 */
create or replace function public.solicitud_chat_vigente(p_de uuid, p_a uuid, p_grupo bigint, p_creado timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_grupo is not null
    and p_creado > now() - interval '30 days'
    and exists (select 1 from public.grupos g where g.id = p_grupo and public.grupo_vigente(g))
    and public.es_miembro(p_grupo, p_de)
    and public.es_miembro(p_grupo, p_a)
    and public.puede_ver(p_a, p_de);
$$;
revoke all on function public.solicitud_chat_vigente(uuid, uuid, bigint, timestamptz) from public, anon, authenticated;

/** Propone hablar a solas a otro integrante del mismo grupo. Devuelve true si ya estáis conectados. */
create or replace function public.proponer_chat(p_grupo bigint, p_otro uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if p_otro is null or p_otro = yo then
    raise exception 'Elige a otra persona' using errcode = 'check_violation';
  end if;
  perform public.bloquear_pareja(yo, p_otro);
  -- Un solo mensaje para todos los casos: no debe revelar si hay un bloqueo,
  -- moderación o «solo mujeres». puede_ver cubre esos tres.
  if not public.es_miembro(p_grupo, yo) or not public.es_miembro(p_grupo, p_otro)
     or not exists (select 1 from public.grupos g where g.id = p_grupo and public.grupo_vigente(g))
     or not public.puede_ver(yo, p_otro) then
    raise exception 'Ese perfil ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if public.son_conexion(yo, p_otro) then
    return true;
  end if;
  if exists (
    select 1 from public.interacciones
    where de_id = yo and a_id = p_otro and tipo = 'juntos' and origen_grupo is not null
  ) then
    return false; -- Ya propuesto: no gasta límite ni insiste.
  end if;
  -- Candado por persona: sin él, varias llamadas a la vez se saltarían el límite.
  perform pg_advisory_xact_lock(hashtext('propuestas_chat:' || yo::text));
  if (select count(*) from public.propuestas_chat where de_id = yo and creado_en > now() - interval '24 hours') >= 5 then
    raise exception 'Has propuesto muchos chats hoy. Vuelve mañana.' using errcode = 'P0001';
  end if;

  -- Solo hace falta el último día: lo anterior se borra (minimización).
  delete from public.propuestas_chat where creado_en < now() - interval '24 hours';
  insert into public.propuestas_chat (de_id) values (yo);
  insert into public.interacciones (de_id, a_id, tipo, origen_grupo)
  values (yo, p_otro, 'juntos', p_grupo)
  on conflict (de_id, a_id) do update
    set tipo = 'juntos', origen_grupo = excluded.origen_grupo, creado_en = now();

  return exists (
    select 1 from public.interacciones where de_id = p_otro and a_id = yo and tipo = 'juntos'
  );
end;
$$;
revoke all on function public.proponer_chat(bigint, uuid) from public, anon;
grant execute on function public.proponer_chat(bigint, uuid) to authenticated;

/** Quién te ha propuesto hablar a solas desde un grupo y aún no has respondido. */
create or replace function public.solicitudes_chat()
returns table (id uuid, usuario text, grupo_id bigint, grupo text, creado_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, g.id, g.nombre, i.creado_en
  from public.interacciones i
  join public.perfiles p on p.id = i.de_id
  left join public.grupos g on g.id = i.origen_grupo
  where i.a_id = (select auth.uid())
    and i.tipo = 'juntos'
    and i.origen_grupo is not null
    and not exists (
      select 1 from public.interacciones r
      where r.de_id = (select auth.uid()) and r.a_id = i.de_id
    )
    and public.solicitud_chat_vigente(i.de_id, (select auth.uid()), i.origen_grupo, i.creado_en)
  order by i.creado_en desc
  limit 50;
$$;
revoke all on function public.solicitudes_chat() from public, anon;
grant execute on function public.solicitudes_chat() to authenticated;

/** Aceptar o ignorar una solicitud de chat. Devuelve true si quedáis conectados. */
create or replace function public.responder_solicitud_chat(p_otro uuid, p_aceptar boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  perform public.bloquear_pareja(yo, p_otro);
  if not exists (
    select 1 from public.interacciones i
    where i.de_id = p_otro and i.a_id = yo and i.tipo = 'juntos'
      and public.solicitud_chat_vigente(i.de_id, yo, i.origen_grupo, i.creado_en)
  ) then
    raise exception 'Esa solicitud ya no existe' using errcode = 'no_data_found';
  end if;

  insert into public.interacciones (de_id, a_id, tipo)
  values (yo, p_otro, case when p_aceptar then 'juntos' else 'pasar' end)
  on conflict (de_id, a_id) do update set tipo = excluded.tipo, creado_en = now();

  return p_aceptar and public.son_conexion(yo, p_otro);
end;
$$;
revoke all on function public.responder_solicitud_chat(uuid, boolean) from public, anon;
grant execute on function public.responder_solicitud_chat(uuid, boolean) to authenticated;

-- Descubre: una decisión nueva desde Descubre borra el origen de grupo, para
-- que no se pueda «revivir» una solicitud antigua sin pasar por el grupo ni
-- por el límite. Igual que la versión anterior salvo el «on conflict».
create or replace function public.decidir(p_otro uuid, p_tipo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if p_tipo not in ('juntos', 'pasar') then
    raise exception 'Decisión no válida' using errcode = 'check_violation';
  end if;
  perform public.bloquear_pareja(yo, p_otro);
  if not public.puede_ver(yo, p_otro) or not public.misma_ruta_vigente(yo, p_otro) then
    raise exception 'Ese perfil ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if p_tipo = 'juntos' and (
    select count(*) from public.interacciones
    where de_id = yo and tipo = 'juntos' and creado_en > now() - interval '24 hours'
  ) >= 50 then
    raise exception 'Has elegido a mucha gente hoy. Vuelve mañana.' using errcode = 'P0001';
  end if;

  insert into public.interacciones (de_id, a_id, tipo)
  values (yo, p_otro, p_tipo)
  on conflict (de_id, a_id) do update set tipo = excluded.tipo, creado_en = now(), origen_grupo = null;

  return p_tipo = 'juntos' and exists (
    select 1 from public.interacciones
    where de_id = p_otro and a_id = yo and tipo = 'juntos'
  );
end;
$$;
