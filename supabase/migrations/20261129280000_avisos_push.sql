-- =============================================================================
-- Avisos (notificaciones push en la web)
--   * Cada navegador/móvil que activa los avisos guarda su suscripción
--     (endpoint del servicio de push del navegador + claves públicas). Solo se
--     gestiona con las funciones de abajo; nadie la lee directamente.
--   * Preferencias en el perfil: mensajes, grupos y conexiones.
--   * Los avisos los manda la función «avisar» (Edge Function, con sesión):
--     la app la llama tras enviar un mensaje, pedir plaza, aceptar o conectar,
--     y la función comprueba que el hecho es real y de quien la llama.
--   * avisos_enviados evita repetir el mismo aviso. Se purga a los 7 días.
-- =============================================================================

create table public.suscripciones_push (
  id         bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  -- Solo servicios de push de los navegadores (Chrome/Android, Firefox, Edge, Safari):
  -- así la función nunca hace peticiones a otros sitios.
  endpoint   text not null unique check (char_length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com|([a-z0-9-]+\.)*push\.apple\.com)/'),
  p256dh     text not null check (char_length(p256dh) between 20 and 200),
  auth       text not null check (char_length(auth) between 8 and 100),
  idioma     text not null default 'es' check (idioma ~ '^[a-z]{2}$'),
  creado_en  timestamptz not null default now()
);
create index suscripciones_push_usuario on public.suscripciones_push (usuario_id);
alter table public.suscripciones_push enable row level security;
revoke all on public.suscripciones_push from anon, authenticated;

-- Registrar este dispositivo (si el mismo navegador estaba con otra cuenta,
-- pasa a la actual: un endpoint es de un solo navegador).
create or replace function public.registrar_aviso_push(p_endpoint text, p_p256dh text, p_auth text, p_idioma text)
returns void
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
  if (select count(*) from public.suscripciones_push where usuario_id = yo and endpoint <> p_endpoint) >= 10 then
    raise exception 'Demasiados dispositivos con avisos' using errcode = 'P0001';
  end if;
  -- Si el endpoint ya era de otra cuenta, solo se reasigna desde el mismo
  -- navegador (mismas claves); así nadie puede quedarse con el de otro.
  delete from public.suscripciones_push s
  where s.endpoint = p_endpoint
    and (s.usuario_id = yo or (s.p256dh = p_p256dh and s.auth = p_auth));
  if exists (select 1 from public.suscripciones_push s where s.endpoint = p_endpoint) then
    raise exception 'Dispositivo no válido' using errcode = 'insufficient_privilege';
  end if;
  insert into public.suscripciones_push (usuario_id, endpoint, p256dh, auth, idioma)
  values (yo, p_endpoint, p_p256dh, p_auth, coalesce(nullif(p_idioma, ''), 'es'));
end;
$$;
revoke all on function public.registrar_aviso_push(text, text, text, text) from public, anon;
grant execute on function public.registrar_aviso_push(text, text, text, text) to authenticated;

create or replace function public.borrar_aviso_push(p_endpoint text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.suscripciones_push
  where endpoint = p_endpoint and usuario_id = (select auth.uid());
$$;
revoke all on function public.borrar_aviso_push(text) from public, anon;
grant execute on function public.borrar_aviso_push(text) to authenticated;

-- ¿Tiene este dispositivo los avisos activados?
create or replace function public.aviso_push_activo(p_endpoint text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.suscripciones_push
                 where endpoint = p_endpoint and usuario_id = (select auth.uid()));
$$;
revoke all on function public.aviso_push_activo(text) from public, anon;
grant execute on function public.aviso_push_activo(text) to authenticated;

-- Preferencias (en el perfil).
alter table public.perfiles
  add column aviso_mensajes   boolean not null default true,
  add column aviso_grupos     boolean not null default true,
  add column aviso_conexiones boolean not null default true;
grant update (aviso_mensajes, aviso_grupos, aviso_conexiones) on public.perfiles to authenticated;
grant insert (aviso_mensajes, aviso_grupos, aviso_conexiones) on public.perfiles to authenticated;

-- Cambiar las preferencias no cuenta como actividad (no sube en Descubre).
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ignorar constant text[] := array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en',
                                   'aviso_mensajes', 'aviso_grupos', 'aviso_conexiones'];
begin
  if (to_jsonb(new) - ignorar) is distinct from (to_jsonb(old) - ignorar) then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

-- Avisos ya enviados (para no repetir). Solo la usa la función «avisar».
create table public.avisos_enviados (
  clave     text primary key check (char_length(clave) <= 200),
  de_id     uuid not null references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);
create index avisos_enviados_de on public.avisos_enviados (de_id, creado_en);
create index avisos_enviados_antiguedad on public.avisos_enviados (creado_en);
alter table public.avisos_enviados enable row level security;
revoke all on public.avisos_enviados from anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-avisos', '37 3 * * *',
      $q$delete from public.avisos_enviados where creado_en < now() - interval '7 days'$q$);
  end if;
exception when others then
  raise notice 'pg_cron no disponible: purga avisos_enviados de otra forma (%).', sqlerrm;
end
$$;

-- Preparar un aviso. Solo la llama la función «avisar» (clave de servicio),
-- con el usuario que ha hecho la acción (p_de, sacado de su sesión). Comprueba
-- que el hecho existe, es reciente y es de p_de; aplica bloqueos,
-- preferencias, un límite por hora y la regla de no repetir. Devuelve los
-- dispositivos a los que avisar (vacío si no toca).
--   mensaje        p_otro = a quien p_de acaba de escribir
--   mensaje_grupo  p_ref = grupo donde p_de acaba de escribir
--   solicitud      p_ref = grupo (p_de pide plaza; se avisa a quien organiza)
--   aceptado       p_ref = grupo, p_otro = aceptado (p_de organiza)
--   conexion       p_otro = la otra persona (los dos dijeron «juntos»)
create or replace function public.preparar_aviso(p_de uuid, p_tipo text, p_ref bigint, p_otro uuid)
returns table (endpoint text, p256dh text, auth text, idioma text, de_id uuid, de_nombre text, grupo_nombre text, grupo_id bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  destinos uuid[] := '{}';
  v_grupo bigint;
  v_grupo_nombre text;
  claves text[] := '{}';
  franja text := to_char(date_trunc('hour', now()) + floor(extract(minute from now()) / 10) * interval '10 minutes', 'YYYYMMDDHH24MI');
  d uuid;
  nuevos uuid[] := '{}';
begin
  if p_de is null or not public.puede_participar(p_de) then
    return;
  end if;
  -- Retención: los avisos enviados se olvidan a los 7 días (también sin pg_cron).
  delete from public.avisos_enviados a where a.creado_en < now() - interval '7 days';
  -- Límite: 60 avisos por hora de quien actúa.
  if (select count(*) from public.avisos_enviados a where a.de_id = p_de and a.creado_en > now() - interval '1 hour') >= 60 then
    return;
  end if;

  if p_tipo = 'mensaje' then
    -- p_de acaba de escribir a p_otro.
    if exists (select 1 from public.mensajes m
               where m.de_id = p_de and m.a_id = p_otro and m.creado_en > now() - interval '2 minutes') then
      destinos := array[p_otro];
    end if;
    -- Como mucho un aviso cada 10 minutos por conversación.
    claves := array['m:' || p_de || ':' || coalesce(p_otro::text, '') || ':' || franja];
  elsif p_tipo = 'mensaje_grupo' then
    if exists (select 1 from public.grupo_mensajes gm
               where gm.grupo_id = p_ref and gm.de_id = p_de and gm.creado_en > now() - interval '2 minutes')
       and exists (select 1 from public.grupo_miembros x
                   where x.grupo_id = p_ref and x.usuario_id = p_de and x.estado = 'miembro') then
      v_grupo := p_ref;
      select coalesce(array_agg(x.usuario_id), '{}') into destinos from public.grupo_miembros x
      where x.grupo_id = v_grupo and x.estado = 'miembro' and x.usuario_id <> p_de;
    end if;
  elsif p_tipo = 'solicitud' then
    select array[g.creador_id], g.id into destinos, v_grupo from public.grupos g
    join public.grupo_miembros x on x.grupo_id = g.id
    where g.id = p_ref and x.usuario_id = p_de and x.estado = 'pendiente';
  elsif p_tipo = 'aceptado' then
    select array[x.usuario_id], g.id into destinos, v_grupo from public.grupos g
    join public.grupo_miembros x on x.grupo_id = g.id
    where g.id = p_ref and g.creador_id = p_de and x.usuario_id = p_otro and x.estado = 'miembro';
  elsif p_tipo = 'conexion' then
    if exists (select 1 from public.interacciones i where i.de_id = p_de and i.a_id = p_otro and i.tipo = 'juntos'
               and i.creado_en > now() - interval '2 minutes')
       and exists (select 1 from public.interacciones i where i.de_id = p_otro and i.a_id = p_de and i.tipo = 'juntos') then
      destinos := array[p_otro];
    end if;
  else
    return;
  end if;

  destinos := array_remove(coalesce(destinos, '{}'), null);
  if cardinality(destinos) = 0 then
    return;
  end if;
  if v_grupo is not null then
    select g.nombre into v_grupo_nombre from public.grupos g where g.id = v_grupo;
  end if;

  foreach d in array destinos loop
    -- Bloqueos en cualquier sentido.
    continue when exists (select 1 from public.bloqueos b
      where (b.bloqueador_id = d and b.bloqueado_id = p_de) or (b.bloqueador_id = p_de and b.bloqueado_id = d));
    -- Preferencias de quien recibe.
    continue when not exists (select 1 from public.perfiles pf where pf.id = d and
      case when p_tipo in ('mensaje', 'mensaje_grupo') then pf.aviso_mensajes
           when p_tipo in ('solicitud', 'aceptado') then pf.aviso_grupos
           else pf.aviso_conexiones end);
    continue when not exists (select 1 from public.suscripciones_push s where s.usuario_id = d);
    -- No repetir.
    -- La clave se guarda como hash: no deja ids de quien recibe en claro.
    insert into public.avisos_enviados (clave, de_id)
    values (md5(case p_tipo
              when 'mensaje' then claves[1]
              when 'mensaje_grupo' then 'g:' || v_grupo || ':' || d || ':' || franja
              when 'solicitud' then 's:' || v_grupo || ':' || p_de
              when 'aceptado' then 'a:' || v_grupo || ':' || d
              else 'c:' || least(p_de, d) || ':' || greatest(p_de, d) end), p_de)
    on conflict do nothing;
    if found then
      nuevos := nuevos || d;
    end if;
  end loop;

  return query
    select s.endpoint, s.p256dh, s.auth, s.idioma, p_de,
           (select pf.usuario from public.perfiles pf where pf.id = p_de), v_grupo_nombre, v_grupo
    from public.suscripciones_push s
    where s.usuario_id = any (nuevos);
end;
$$;
revoke all on function public.preparar_aviso(uuid, text, bigint, uuid) from public, anon, authenticated;
grant execute on function public.preparar_aviso(uuid, text, bigint, uuid) to service_role;

-- Dispositivos que el servicio de push da por caducados (404/410).
create or replace function public.olvidar_avisos_push(p_endpoints text[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.suscripciones_push where endpoint = any (p_endpoints);
$$;
revoke all on function public.olvidar_avisos_push(text[]) from public, anon, authenticated;
grant execute on function public.olvidar_avisos_push(text[]) to service_role;

-- Descargar mis datos: añade los dispositivos con avisos.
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
                                          'organizo', g.creador_id = m.usuario_id, 'desde', m.creado_en))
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
    'avisos_dispositivos', coalesce((
      select jsonb_agg(jsonb_build_object('idioma', s.idioma, 'desde', s.creado_en) order by s.id)
      from public.suscripciones_push s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
