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
    -- Cada rama usa su índice (esto se consulta cada 30 segundos).
    and q.id in (
      select a.id from public.quedadas a where a.creador_id = u
      union select b.id from public.quedadas b where b.con_id = u
      union select c.id from public.quedadas c join public.grupo_miembros m on m.grupo_id = c.grupo_id
            where m.usuario_id = u and m.estado = 'miembro')
    and q.cuando > now() - interval '1 hour'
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

-- Igual que antes, pero repetir la misma respuesta no cuenta como novedad y
-- solo se puede contestar hasta 1 hora después de la hora prevista.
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
     or q.cuando < now() - interval '1 hour' then
    raise exception 'Esa quedada ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  insert into public.quedada_respuestas as r (quedada_id, usuario_id, voy) values (p_id, yo, coalesce(p_voy, false))
  on conflict (quedada_id, usuario_id) do update set voy = excluded.voy, creado_en = now()
  where r.voy is distinct from excluded.voy;
end;
$$;
revoke all on function public.responder_quedada(bigint, boolean) from public, anon;
grant execute on function public.responder_quedada(bigint, boolean) to authenticated;

-- Descargar mis datos: igual que en 20261221120000_opiniones.sql, con lo visto.
create or replace function public.exportar_mis_datos()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exportado_en', now(),
    'cuenta', (
      select jsonb_build_object('id', u.id, 'email', u.email, 'creada_en', u.created_at)
      from auth.users u where u.id = (select auth.uid())
    ),
    'perfil', (select to_jsonb(p) from public.perfiles p where p.id = (select auth.uid())),
    'consentimientos', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.id)
      from public.consentimientos c where c.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'bloqueos', coalesce((
      select jsonb_agg(jsonb_build_object('bloqueado_id', b.bloqueado_id, 'creado_en', b.creado_en))
      from public.bloqueos b where b.bloqueador_id = (select auth.uid())
    ), '[]'::jsonb),
    'denuncias_enviadas', coalesce((
      select jsonb_agg(jsonb_build_object('motivo', d.motivo, 'detalle', d.detalle, 'estado', d.estado,
                                          'texto_denunciado', d.texto_denunciado, 'creado_en', d.creado_en))
      from public.denuncias d where d.denunciante_id = (select auth.uid())
    ), '[]'::jsonb),
    'decisiones', coalesce((
      select jsonb_agg(jsonb_build_object('sobre', i.a_id, 'tipo', i.tipo, 'creado_en', i.creado_en))
      from public.interacciones i where i.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('a', m.a_id, 'texto', m.texto, 'creado_en', m.creado_en, 'leido_en', m.leido_en) order by m.id)
      from public.mensajes m where m.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_recibidos', coalesce((
      select jsonb_agg(jsonb_build_object('de', m.de_id, 'texto', m.texto, 'creado_en', m.creado_en) order by m.id)
      from public.mensajes m where m.a_id = (select auth.uid())
    ), '[]'::jsonb),
    'grupos', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'estado', m.estado,
                                          'organizo', g.creador_id = m.usuario_id, 'desde', m.creado_en,
                                          'presentacion', nullif(m.presentacion, '')))
      from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id
      where m.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_grupo_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'texto', x.texto, 'creado_en', x.creado_en) order by x.id)
      from public.grupo_mensajes x join public.grupos g on g.id = x.grupo_id
      where x.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'sellos', coalesce((
      select jsonb_agg(jsonb_build_object('ruta', s.ruta_id, 'etapa', s.etapa, 'dia', s.dia) order by s.dia, s.etapa)
      from public.sellos s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'quedadas_propuestas', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', q.lugar, 'cuando', q.cuando, 'nota', q.nota, 'creada', q.creado_en) order by q.id)
      from public.quedadas q where q.creador_id = (select auth.uid())
    ), '[]'::jsonb),
    'quedadas_respuestas', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', q.lugar, 'cuando', q.cuando, 'voy', r.voy) order by q.id)
      from public.quedada_respuestas r join public.quedadas q on q.id = r.quedada_id
      where r.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'quedadas_vistas', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', q.lugar, 'cuando', q.cuando, 'visto_en', v.visto_en) order by q.id)
      from public.quedada_vistas v join public.quedadas q on q.id = v.quedada_id
      where v.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'avisos_dispositivos', coalesce((
      select jsonb_agg(jsonb_build_object('idioma', s.idioma, 'desde', s.creado_en) order by s.id)
      from public.suscripciones_push s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'pases', coalesce((
      select jsonb_agg(jsonb_build_object('plan', d.plan, 'valido_hasta', d.valido_hasta, 'origen', d.origen,
                                          'creado_en', d.creado_en) order by d.id)
      from public.derechos d where d.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'verificaciones', coalesce((
      select jsonb_agg(jsonb_build_object('gesto', v.gesto, 'estado', v.estado, 'selfie_path', v.selfie_path,
                                          'creado_en', v.creado_en, 'revisado_en', v.revisado_en) order by v.id)
      from public.verificaciones v where v.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    -- Grupos a los que dijiste «no» en Descubre.
    'grupos_descartados', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'creado_en', d.creado_en) order by d.creado_en)
      from public.grupos_descartados d join public.grupos g on g.id = d.grupo_id
      where d.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    -- Horas de tus últimas solicitudes de plaza (solo para el límite diario; duran 2 días).
    'solicitudes_plaza', coalesce((
      select jsonb_agg(s.creado_en order by s.creado_en)
      from public.solicitudes_grupo_hechas s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    -- Opiniones que has enviado al equipo.
    'opiniones', coalesce((
      select jsonb_agg(jsonb_build_object('texto', o.texto, 'creado_en', o.creado_en) order by o.id)
      from public.opiniones o where o.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
