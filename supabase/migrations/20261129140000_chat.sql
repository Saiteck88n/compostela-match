-- =============================================================================
-- Compostela Match · Fase 3C1 · Chat 1 a 1 entre conexiones
--   * Solo se puede escribir y leer mientras la conexión es mutua y vigente,
--     ninguno está bloqueado, oculto ni moderado.
--   * Nadie lee, inserta, edita ni borra mensajes directamente: todo pasa por
--     funciones (sin oráculos sobre quién es conexión de quién).
--   * "Leído" es opcional y recíproco, y solo se marca cuando la app lo pide
--     (pantalla en primer plano).
--   * Un mensaje se puede denunciar; si ya hay denuncia abierta contra esa
--     persona, se añade como prueba. Se guarda copia del texto.
--   * Retención: mensajes de conexiones que ya no están vigentes se borran a
--     los 30 días; cualquier mensaje, a los 180. Lo ejecuta pg_cron a diario.
-- =============================================================================

-- ¿Confirmar lectura? Recíproco: si no la das, tampoco la ves.
alter table public.perfiles add column confirmar_lectura boolean not null default true;
grant update (confirmar_lectura) on public.perfiles to authenticated;
grant insert (confirmar_lectura) on public.perfiles to authenticated;

create table public.mensajes (
  id         bigint generated always as identity primary key,
  de_id      uuid not null references auth.users (id) on delete cascade,
  a_id       uuid not null references auth.users (id) on delete cascade,
  texto      text not null check (char_length(texto) between 1 and 1000),
  creado_en  timestamptz not null default now(),
  leido_en   timestamptz,
  check (de_id <> a_id)
);
create index mensajes_enviados on public.mensajes (de_id, a_id, id desc);
create index mensajes_recibidos on public.mensajes (a_id, de_id, id desc);
create index mensajes_ritmo on public.mensajes (de_id, creado_en);
create index mensajes_antiguedad on public.mensajes (creado_en);

-- Sin acceso directo de ningún tipo: solo a través de las funciones.
alter table public.mensajes enable row level security;
revoke all on public.mensajes from anon, authenticated;

-- Pruebas adicionales de una denuncia (mensajes posteriores a la primera).
create table public.denuncia_mensajes (
  denuncia_id bigint not null references public.denuncias (id) on delete cascade,
  mensaje_id  bigint not null,
  texto       text not null check (char_length(texto) <= 1000),
  creado_en   timestamptz not null default now(),
  primary key (denuncia_id, mensaje_id)
);
alter table public.denuncia_mensajes enable row level security;
revoke all on public.denuncia_mensajes from anon, authenticated;

alter table public.denuncias
  add column mensaje_id bigint,
  add column texto_denunciado text check (texto_denunciado is null or char_length(texto_denunciado) <= 1000);

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------

-- Limpia un mensaje: quita caracteres invisibles y de control de dirección,
-- recorta espacios en los extremos y como mucho dos saltos de línea seguidos.
create or replace function public.limpiar_mensaje(t text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
           regexp_replace(
             regexp_replace(coalesce(t, ''), '[\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF\u0001-\u0008\u000B\u000C\u000E-\u001F]', '', 'g'),
             '^\s+|\s+$', '', 'g'),
           '\n{3,}', E'\n\n', 'g');
$$;

-- ¿Pueden hablar? Conexión vigente y ambos visibles, sin bloqueos.
create or replace function public.pueden_hablar(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.son_conexion(a, b) and public.puede_ver(a, b);
$$;
revoke all on function public.pueden_hablar(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enviar
-- ---------------------------------------------------------------------------
create or replace function public.enviar_mensaje(p_a uuid, p_texto text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  limpio text := public.limpiar_mensaje(p_texto);
  nuevo bigint;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if char_length(limpio) = 0 or char_length(limpio) > 1000 then
    raise exception 'El mensaje tiene que tener entre 1 y 1000 caracteres' using errcode = 'check_violation';
  end if;
  -- Candado por emisor (límite exacto) y por pareja (frente a bloqueos).
  perform pg_advisory_xact_lock(hashtext('mensajes:' || yo::text));
  perform public.bloquear_pareja(yo, p_a);
  if not public.pueden_hablar(yo, p_a) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;
  -- Anti-spam: 20 por minuto y 300 al día por persona.
  if (select count(*) from public.mensajes where de_id = yo and creado_en > now() - interval '1 minute') >= 20
     or (select count(*) from public.mensajes where de_id = yo and creado_en > now() - interval '24 hours') >= 300 then
    raise exception 'Vas muy rápido. Espera un poco antes de seguir escribiendo.' using errcode = 'P0001';
  end if;

  insert into public.mensajes (de_id, a_id, texto) values (yo, p_a, limpio) returning id into nuevo;
  return nuevo;
end;
$$;
revoke all on function public.enviar_mensaje(uuid, text) from public, anon;
grant execute on function public.enviar_mensaje(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Leer (sin marcar) y marcar como leído (aparte)
-- ---------------------------------------------------------------------------
create or replace function public.conversacion(p_con uuid, p_antes_de bigint default null, p_limite int default 50)
returns table (id bigint, mio boolean, texto text, creado_en timestamptz, leido boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  -- El "leído" solo se enseña si los dos confirman lectura.
  confirmar boolean;
begin
  if yo is null or not public.pueden_hablar(yo, p_con) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;
  select bool_and(p.confirmar_lectura) into confirmar
  from public.perfiles p where p.id in (yo, p_con);

  return query
    select c.id, c.mio, c.texto, c.creado_en, coalesce(confirmar, false) and c.leido_en is not null
    from (
      (select m.id, true as mio, m.texto, m.creado_en, m.leido_en
         from public.mensajes m
        where m.de_id = yo and m.a_id = p_con and (p_antes_de is null or m.id < p_antes_de)
        order by m.id desc limit 100)
      union all
      (select m.id, false, m.texto, m.creado_en, m.leido_en
         from public.mensajes m
        where m.de_id = p_con and m.a_id = yo and (p_antes_de is null or m.id < p_antes_de)
        order by m.id desc limit 100)
    ) c
    order by c.id desc
    limit least(greatest(coalesce(p_limite, 50), 1), 100);
end;
$$;
revoke all on function public.conversacion(uuid, bigint, int) from public, anon;
grant execute on function public.conversacion(uuid, bigint, int) to authenticated;

-- La app la llama solo con la conversación en pantalla y en primer plano.
create or replace function public.marcar_leidos(p_con uuid, p_hasta bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null or not public.pueden_hablar(yo, p_con) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;
  update public.mensajes set leido_en = now()
  where de_id = p_con and a_id = yo and leido_en is null and id <= p_hasta;
end;
$$;
revoke all on function public.marcar_leidos(uuid, bigint) from public, anon;
grant execute on function public.marcar_leidos(uuid, bigint) to authenticated;

-- Nombre de una conexión (para la cabecera del chat: nunca por la URL).
create or replace function public.nombre_conexion(p_con uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.usuario from public.perfiles p
  where p.id = p_con and public.pueden_hablar((select auth.uid()), p_con);
$$;
revoke all on function public.nombre_conexion(uuid) from public, anon;
grant execute on function public.nombre_conexion(uuid) to authenticated;

-- Mensajes sin leer por conexión (para los avisos en la lista).
create or replace function public.sin_leer()
returns table (de_id uuid, cuantos bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select m.de_id, count(*)
  from public.mensajes m
  where m.a_id = (select auth.uid()) and m.leido_en is null
    and public.pueden_hablar(m.a_id, m.de_id)
  group by m.de_id;
$$;
revoke all on function public.sin_leer() from public, anon;
grant execute on function public.sin_leer() to authenticated;

-- ---------------------------------------------------------------------------
-- Denunciar un mensaje (o añadirlo como prueba a la denuncia abierta)
-- ---------------------------------------------------------------------------
create or replace function public.denunciar_mensaje(p_mensaje bigint, p_motivo text, p_detalle text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  m public.mensajes;
  abierta bigint;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  select * into m from public.mensajes where id = p_mensaje;
  -- Solo quien lo recibió puede denunciarlo.
  if m.id is null or m.a_id <> yo then
    raise exception 'No puedes denunciar ese mensaje' using errcode = 'insufficient_privilege';
  end if;

  select d.id into abierta from public.denuncias d
  where d.denunciante_id = yo and d.denunciado_id = m.de_id and d.estado = 'pendiente';

  if abierta is null then
    insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle, mensaje_id, texto_denunciado)
    values (yo, m.de_id, p_motivo, left(coalesce(p_detalle, ''), 500), m.id, m.texto);
  else
    -- Ya hay denuncia abierta: el mensaje se añade como prueba (no suma
    -- denunciantes). Como mucho 20 pruebas por denuncia.
    if (select count(*) from public.denuncia_mensajes where denuncia_id = abierta) >= 20 then
      raise exception 'Ya has aportado muchas pruebas a esta denuncia.' using errcode = 'P0001';
    end if;
    insert into public.denuncia_mensajes (denuncia_id, mensaje_id, texto)
    values (abierta, m.id, m.texto)
    on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.denunciar_mensaje(bigint, text, text) from public, anon;
grant execute on function public.denunciar_mensaje(bigint, text, text) to authenticated;

-- La cola de moderación muestra el texto denunciado y las pruebas añadidas.
drop function if exists public.denuncias_pendientes();
create function public.denuncias_pendientes()
returns table (id bigint, denunciado_id uuid, usuario text, motivo text, detalle text,
               texto_denunciado text, pruebas text[], creado_en timestamptz, total_abiertas bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.denunciado_id, p.usuario, d.motivo, d.detalle, d.texto_denunciado,
         array(select dm.texto from public.denuncia_mensajes dm where dm.denuncia_id = d.id order by dm.creado_en),
         d.creado_en, count(*) over (partition by d.denunciado_id)
  from public.denuncias d
  left join public.perfiles p on p.id = d.denunciado_id
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
  order by (d.motivo = 'menor') desc, d.creado_en;
$$;
revoke all on function public.denuncias_pendientes() from public, anon;
grant execute on function public.denuncias_pendientes() to authenticated;

-- ---------------------------------------------------------------------------
-- Retención
-- ---------------------------------------------------------------------------
create or replace function public.purgar_mensajes_antiguos()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  -- Conexiones que ya no están vigentes: 30 días. Cualquier mensaje: 180.
  delete from public.mensajes m
  where (m.creado_en < now() - interval '30 days' and not public.son_conexion(m.de_id, m.a_id))
     or m.creado_en < now() - interval '180 days';
  get diagnostics n = row_count;
  -- Copias de texto en denuncias ya resueltas: un año tras la revisión.
  update public.denuncias set texto_denunciado = null
  where texto_denunciado is not null and estado <> 'pendiente' and revisado_en < now() - interval '365 days';
  delete from public.denuncia_mensajes dm
  using public.denuncias d
  where d.id = dm.denuncia_id and d.estado <> 'pendiente' and d.revisado_en < now() - interval '365 days';
  return n;
end;
$$;
revoke all on function public.purgar_mensajes_antiguos() from public, anon, authenticated;

-- Tarea diaria (si pg_cron está disponible en el servidor).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-mensajes', '17 3 * * *', 'select public.purgar_mensajes_antiguos()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: programa purgar_mensajes_antiguos() de otra forma (%).', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- Exportación RGPD: mensajes enviados y recibidos, denuncias con su texto
-- ---------------------------------------------------------------------------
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
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
