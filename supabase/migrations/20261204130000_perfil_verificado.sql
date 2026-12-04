-- =============================================================================
-- Perfil verificado (gratis, siempre: es seguridad)
--   * Pides verificarte: el servidor elige un gesto al azar (p. ej. «pulgar
--     arriba») y te haces un selfie haciéndolo. Así no vale una foto vieja.
--   * El selfie va a un bucket privado (`verificaciones/<tu id>/…`). Solo lo
--     ven tú y las personas moderadoras, que lo comparan con tu foto de perfil.
--   * Al decidir, la app de moderación borra el selfie. Si nadie decide en 14
--     días, la solicitud caduca; los selfies sin solicitud en revisión se
--     borran al día siguiente (lo hace la app de moderación al abrir la cola).
--   * La marca va ligada al fichero exacto de la foto de perfil que se revisó:
--     si cambias la foto (o la borras y subes otra con el mismo nombre), se pierde.
--   * Sin reconocimiento facial automático: lo mira una persona.
--   * Límites: una solicitud abierta a la vez y como mucho 3 cada 30 días.
-- =============================================================================

alter table public.perfiles add column verificado boolean not null default false;
-- Fichero (storage.objects.id) de la foto de perfil que se revisó.
alter table public.perfiles add column verificado_foto uuid;
-- Sin grant: solo lo cambian las funciones de aquí.

-- Las fotos no se sobrescriben: la app siempre sube con un nombre nuevo. Así
-- nadie cambia la imagen de una foto ya verificada manteniendo la marca.
drop policy if exists "fotos: el dueño reemplaza las suyas" on storage.objects;

-- Cambiar de foto quita la marca (la verificación era con la foto anterior).
create or replace function public.foto_nueva_sin_verificar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.foto_path is distinct from old.foto_path then
    new.verificado := false;
    new.verificado_foto := null;
  end if;
  return new;
end;
$$;
create trigger perfiles_foto_nueva_sin_verificar
  before update of foto_path on public.perfiles
  for each row execute function public.foto_nueva_sin_verificar();

create table public.verificaciones (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references public.perfiles (id) on delete cascade,
  gesto       text not null check (gesto in ('pulgar', 'mano', 'victoria', 'oreja', 'tres')),
  -- Fichero de la foto de perfil al enviar (lo que compara moderación).
  foto_objeto uuid,
  selfie_path text check (selfie_path is null or selfie_path like usuario_id::text || '/%'),
  estado      text not null default 'preparando'
              check (estado in ('preparando', 'pendiente', 'aprobada', 'rechazada', 'caducada')),
  creado_en   timestamptz not null default now(),
  revisado_en timestamptz
);
create index verificaciones_usuario on public.verificaciones (usuario_id, creado_en);
create index verificaciones_pendientes on public.verificaciones (creado_en) where estado = 'pendiente';
alter table public.verificaciones enable row level security;
revoke all on public.verificaciones from anon, authenticated;

-- Bucket privado para los selfies (como mucho 1 MB, solo JPEG).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verificaciones', 'verificaciones', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "verificaciones: el dueño sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'verificaciones' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "verificaciones: lo ve el dueño o moderación"
  on storage.objects for select to authenticated
  using (bucket_id = 'verificaciones'
         and ((storage.foldername(name))[1] = (select auth.uid())::text
              or (select public.soy_moderador())));
create policy "verificaciones: lo borra el dueño o moderación"
  on storage.objects for delete to authenticated
  using (bucket_id = 'verificaciones'
         and ((storage.foldername(name))[1] = (select auth.uid())::text
              or (select public.soy_moderador())));
-- (Las políticas usan soy_moderador(), que sí puede llamar quien consulta.)
-- Moderación necesita ver la foto de perfil para comparar.
create policy "fotos: moderación las ve"
  on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (select public.soy_moderador()));

-- ¿Sigue verificada? Marca puesta y la foto actual es el mismo fichero revisado.
create or replace function public.sigue_verificado(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select p.verificado and exists (
      select 1 from storage.objects o
      where o.id = p.verificado_foto and o.bucket_id = 'fotos' and o.name = p.foto_path)
    from public.perfiles p where p.id = p_id), false);
$$;
revoke all on function public.sigue_verificado(uuid) from public, anon, authenticated;

-- Estado de mi verificación (para la pantalla de perfil).
create or replace function public.mi_verificacion()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'verificado', public.sigue_verificado((select auth.uid())),
    'estado', (select v.estado from public.verificaciones v
               where v.usuario_id = (select auth.uid()) order by v.id desc limit 1),
    'gesto', (select v.gesto from public.verificaciones v
              where v.usuario_id = (select auth.uid()) and v.estado = 'preparando' order by v.id desc limit 1)
  );
$$;
revoke all on function public.mi_verificacion() from public, anon;
grant execute on function public.mi_verificacion() to authenticated;

-- Paso 1: pedir un gesto. Devuelve la clave del gesto.
create or replace function public.empezar_verificacion()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g text := (array['pulgar', 'mano', 'victoria', 'oreja', 'tres'])[1 + floor(random() * 5)::int];
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil para verificarlo' using errcode = 'insufficient_privilege';
  end if;
  if not exists (select 1 from public.perfiles where id = yo and foto_path is not null) then
    raise exception 'Pon primero una foto de perfil en la que se te vea la cara.' using errcode = 'P0001';
  end if;
  if public.sigue_verificado(yo) then
    raise exception 'Tu perfil ya está verificado.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('verificacion:' || yo::text));
  if exists (select 1 from public.verificaciones where usuario_id = yo and estado = 'pendiente') then
    raise exception 'Ya tienes una verificación en revisión.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.verificaciones
      where usuario_id = yo and estado <> 'preparando' and creado_en > now() - interval '30 days') >= 3 then
    raise exception 'Has pedido muchas verificaciones. Vuelve a intentarlo dentro de unos días.' using errcode = 'P0001';
  end if;
  delete from public.verificaciones where usuario_id = yo and estado = 'preparando';
  insert into public.verificaciones (usuario_id, gesto) values (yo, g);
  return g;
end;
$$;
revoke all on function public.empezar_verificacion() from public, anon;
grant execute on function public.empezar_verificacion() to authenticated;

-- Paso 2: el selfie ya está subido; queda en revisión.
create or replace function public.enviar_verificacion(p_selfie text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  v public.verificaciones;
  foto uuid;
begin
  select * into v from public.verificaciones
  where usuario_id = yo and estado = 'preparando' order by id desc limit 1 for update;
  if v.id is null then
    raise exception 'Empieza otra vez la verificación.' using errcode = 'P0001';
  end if;
  -- El selfie tiene que ser tuyo y posterior a conocer el gesto (no vale uno viejo).
  if yo is null or p_selfie is null or p_selfie not like yo::text || '/%'
     or not exists (select 1 from storage.objects o
                    where o.bucket_id = 'verificaciones' and o.name = p_selfie
                      and o.owner_id = yo::text and o.created_at >= v.creado_en) then
    raise exception 'No se ha recibido el selfie.' using errcode = 'P0001';
  end if;
  select o.id into foto from public.perfiles p
  join storage.objects o on o.bucket_id = 'fotos' and o.name = p.foto_path
  where p.id = yo;
  if foto is null then
    raise exception 'Pon primero una foto de perfil en la que se te vea la cara.' using errcode = 'P0001';
  end if;
  update public.verificaciones
  set selfie_path = p_selfie, foto_objeto = foto, estado = 'pendiente', creado_en = now()
  where id = v.id;
end;
$$;
revoke all on function public.enviar_verificacion(text) from public, anon;
grant execute on function public.enviar_verificacion(text) to authenticated;

-- Moderación: cola de verificaciones (con la ruta del selfie y de la foto).
create or replace function public.verificaciones_pendientes()
returns table (id bigint, usuario_id uuid, usuario text, gesto text, selfie_path text, foto_path text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_moderador((select auth.uid())) then
    raise exception 'Solo moderación' using errcode = 'insufficient_privilege';
  end if;
  return query
    select v.id, v.usuario_id, p.usuario, v.gesto, v.selfie_path, p.foto_path, v.creado_en
    from public.verificaciones v join public.perfiles p on p.id = v.usuario_id
    where v.estado = 'pendiente'
    order by v.creado_en
    limit 50;
end;
$$;
revoke all on function public.verificaciones_pendientes() from public, anon;
grant execute on function public.verificaciones_pendientes() to authenticated;

-- Moderación: decidir. Devuelve la ruta del selfie para borrarlo de Storage.
create or replace function public.resolver_verificacion(p_id bigint, p_aprobar boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.verificaciones;
begin
  if not public.es_moderador((select auth.uid())) then
    raise exception 'Solo moderación' using errcode = 'insufficient_privilege';
  end if;
  select * into v from public.verificaciones where id = p_id and estado = 'pendiente' for update;
  if v.id is null then
    raise exception 'Esa verificación ya no está pendiente' using errcode = 'P0001';
  end if;
  if v.usuario_id = (select auth.uid()) then
    raise exception 'Otra persona de moderación tiene que revisar tu verificación.' using errcode = 'P0001';
  end if;
  update public.verificaciones
  set estado = case when coalesce(p_aprobar, false) then 'aprobada' else 'rechazada' end,
      revisado_en = now(), selfie_path = null
  where id = p_id;
  if coalesce(p_aprobar, false) then
    -- Ligada a la foto que vio moderación: si ya la ha cambiado, la marca no vale.
    update public.perfiles set verificado = true, verificado_foto = v.foto_objeto where id = v.usuario_id;
  end if;
  return v.selfie_path;
end;
$$;
revoke all on function public.resolver_verificacion(bigint, boolean) from public, anon;
grant execute on function public.resolver_verificacion(bigint, boolean) to authenticated;

-- Quién de una lista está verificado (solo entre quien puedes ver).
create or replace function public.verificados(p_ids uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id from public.perfiles p
  where p.id = any (p_ids[1:50]) and p.verificado and public.sigue_verificado(p.id)
    and public.puede_ver((select auth.uid()), p.id);
$$;
revoke all on function public.verificados(uuid[]) from public, anon;
grant execute on function public.verificados(uuid[]) to authenticated;

-- Moderación, al abrir la cola: caduca lo que lleva 14 días sin decidir y
-- devuelve los selfies que ya no hacen falta (sin solicitud en revisión y con
-- más de un día) para borrarlos por la API de Storage.
create or replace function public.selfies_para_borrar()
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_moderador((select auth.uid())) then
    raise exception 'Solo moderación' using errcode = 'insufficient_privilege';
  end if;
  update public.verificaciones set estado = 'caducada', selfie_path = null, revisado_en = now()
  where estado = 'pendiente' and creado_en < now() - interval '14 days';
  return query
    select o.name from storage.objects o
    where o.bucket_id = 'verificaciones' and o.created_at < now() - interval '1 day'
      and not exists (select 1 from public.verificaciones v
                      where v.estado = 'pendiente' and v.selfie_path = o.name)
    order by o.created_at
    limit 100;
end;
$$;
revoke all on function public.selfies_para_borrar() from public, anon;
grant execute on function public.selfies_para_borrar() to authenticated;

-- Cambiar la verificación o los avisos no cuenta como actividad (no sube en Descubre).
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ignorar constant text[] := array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en',
                                   'aviso_mensajes', 'aviso_grupos', 'aviso_conexiones', 'aviso_actividad',
                                   'verificado', 'verificado_foto'];
begin
  if (to_jsonb(new) - ignorar) is distinct from (to_jsonb(old) - ignorar) then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

-- Exportación de datos: como en 20261204100000_planes.sql, más las verificaciones.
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
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;

