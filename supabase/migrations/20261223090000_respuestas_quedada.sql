-- =============================================================================
-- Novedades de quedadas: «alguien ha contestado»
--   * Cuando alguien responde «Voy» o «No puedo», las demás personas del chat o
--     del grupo ven un icono en Chats hasta que abren esa conversación.
--   * Solo se cuentan respuestas que ya podían ver (mismas reglas que
--     quedadas_de): nunca de alguien con un bloqueo ni de quien salió del grupo.
--   * Se guarda cuándo miró cada persona la quedada, solo para su propio
--     contador: no se muestra a nadie y se borra con la quedada (7 días).
-- =============================================================================

create table public.quedada_vistas (
  quedada_id bigint not null references public.quedadas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  visto_en   timestamptz not null default now(),
  primary key (quedada_id, usuario_id)
);
create index quedada_vistas_usuario on public.quedada_vistas (usuario_id);
alter table public.quedada_vistas enable row level security;
revoke all on public.quedada_vistas from anon, authenticated;

-- Las respuestas de antes de esta novedad no salen como nuevas.
insert into public.quedada_vistas (quedada_id, usuario_id)
select q.id, u.id
from public.quedadas q
cross join lateral (
  select q.creador_id as id
  union select q.con_id where q.con_id is not null
  union select m.usuario_id from public.grupo_miembros m where m.grupo_id = q.grupo_id and m.estado = 'miembro'
) u;

-- Respuestas de otras personas que `u` no ha visto, por quedada.
create or replace function public.quedadas_con_novedad(u uuid)
returns table (quedada_id bigint, con_id uuid, grupo_id bigint, cuantas int)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id,
         case when q.con_id is null then null when q.creador_id = u then q.con_id else q.creador_id end,
         q.grupo_id,
         count(*)::int
  from public.quedadas q
  join public.quedada_respuestas r on r.quedada_id = q.id
  left join public.quedada_vistas v on v.quedada_id = q.id and v.usuario_id = u
  where u is not null
    and (q.creador_id = u or q.con_id = u
         or q.grupo_id in (select m.grupo_id from public.grupo_miembros m where m.usuario_id = u and m.estado = 'miembro'))
    and q.cuando > now() - interval '6 hours'
    -- Quien propone ya va: eso no es una respuesta.
    and r.usuario_id <> u and r.usuario_id <> q.creador_id
    and r.creado_en > coalesce(v.visto_en, '-infinity'::timestamptz)
    and public.puede_ver_quedada(q, u)
    and (q.grupo_id is null or public.puede_chatear_grupo(q.grupo_id, r.usuario_id))
    and not public.hay_bloqueo(u, r.usuario_id)
  group by q.id;
$$;
revoke all on function public.quedadas_con_novedad(uuid) from public, anon, authenticated;

-- Contador propio, por chat (con_id) o por grupo (grupo_id).
create or replace function public.respuestas_sin_ver()
returns table (con_id uuid, grupo_id bigint, cuantas int)
language sql
stable
security definer
set search_path = ''
as $$
  select n.con_id, n.grupo_id, sum(n.cuantas)::int
  from public.quedadas_con_novedad((select auth.uid())) n
  group by n.con_id, n.grupo_id;
$$;
revoke all on function public.respuestas_sin_ver() from public, anon;
grant execute on function public.respuestas_sin_ver() to authenticated;

-- Al abrir la conversación. Solo escribe si había algo sin ver.
create or replace function public.marcar_respuestas_vistas(p_con uuid, p_grupo bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.quedada_vistas (quedada_id, usuario_id)
  select n.quedada_id, (select auth.uid())
  from public.quedadas_con_novedad((select auth.uid())) n
  where n.con_id = p_con or n.grupo_id = p_grupo
  on conflict (quedada_id, usuario_id) do update set visto_en = now();
$$;
revoke all on function public.marcar_respuestas_vistas(uuid, bigint) from public, anon;
grant execute on function public.marcar_respuestas_vistas(uuid, bigint) to authenticated;

-- Igual que antes, pero repetir la misma respuesta no cuenta como novedad.
create or replace function public.responder_quedada(p_id bigint, p_voy boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  q public.quedadas;
begin
  select * into q from public.quedadas where public.quedadas.id = p_id;
  if yo is null or q.id is null or not public.puede_ver_quedada(q, yo)
     or q.cuando < now() - interval '6 hours' then
    raise exception 'Esa quedada ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  insert into public.quedada_respuestas as r (quedada_id, usuario_id, voy) values (p_id, yo, coalesce(p_voy, false))
  on conflict (quedada_id, usuario_id) do update set voy = excluded.voy, creado_en = now()
  where r.voy is distinct from excluded.voy;
end;
$$;
revoke all on function public.responder_quedada(bigint, boolean) from public, anon;
grant execute on function public.responder_quedada(bigint, boolean) to authenticated;
