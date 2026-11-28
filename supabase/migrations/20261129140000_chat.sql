-- =============================================================================
-- Compostela Match · Fase 3C1 · Chat 1 a 1 entre conexiones
--   * Solo se puede escribir y leer mientras la conexión es mutua y vigente,
--     ninguno está bloqueado, oculto ni moderado.
--   * Los mensajes se envían con una función (límites anti-spam); nadie los
--     inserta, edita ni borra directamente.
--   * Un mensaje se puede denunciar: la denuncia guarda una copia del texto
--     para que la moderación pueda revisarlo aunque luego se borre.
-- =============================================================================

create table public.mensajes (
  id         bigint generated always as identity primary key,
  de_id      uuid not null references auth.users (id) on delete cascade,
  a_id       uuid not null references auth.users (id) on delete cascade,
  texto      text not null check (char_length(btrim(texto)) between 1 and 1000),
  creado_en  timestamptz not null default now(),
  leido_en   timestamptz,
  check (de_id <> a_id)
);
create index mensajes_conversacion on public.mensajes (least(de_id, a_id), greatest(de_id, a_id), id desc);
create index mensajes_recibidos on public.mensajes (a_id, leido_en) where leido_en is null;

alter table public.mensajes enable row level security;
revoke all on public.mensajes from anon, authenticated;
-- Lectura directa solo de los propios, y solo con conexión vigente. No hay
-- insert/update/delete: todo pasa por las funciones de abajo.
grant select on public.mensajes to authenticated;

create policy "mensaje: lo ven emisor y receptor mientras sean conexión"
  on public.mensajes for select to authenticated
  using (
    (select auth.uid()) in (de_id, a_id)
    and public.son_conexion(de_id, a_id)
    and public.puede_ver(de_id, a_id)
  );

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
  limpio text := btrim(coalesce(p_texto, ''));
  nuevo bigint;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if char_length(limpio) = 0 or char_length(limpio) > 1000 then
    raise exception 'El mensaje tiene que tener entre 1 y 1000 caracteres' using errcode = 'check_violation';
  end if;
  perform public.bloquear_pareja(yo, p_a);
  if not (public.son_conexion(yo, p_a) and public.puede_ver(yo, p_a)) then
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
-- Leer una conversación (y marcar como leídos los recibidos)
-- ---------------------------------------------------------------------------
create or replace function public.conversacion(p_con uuid, p_antes_de bigint default null, p_limite int default 50)
returns table (id bigint, mio boolean, texto text, creado_en timestamptz, leido boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null or not (public.son_conexion(yo, p_con) and public.puede_ver(yo, p_con)) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;

  update public.mensajes set leido_en = now()
  where de_id = p_con and a_id = yo and leido_en is null;

  return query
    select m.id, m.de_id = yo, m.texto, m.creado_en, m.leido_en is not null
    from public.mensajes m
    where ((m.de_id = yo and m.a_id = p_con) or (m.de_id = p_con and m.a_id = yo))
      and (p_antes_de is null or m.id < p_antes_de)
    order by m.id desc
    limit least(greatest(coalesce(p_limite, 50), 1), 100);
end;
$$;
revoke all on function public.conversacion(uuid, bigint, int) from public, anon;
grant execute on function public.conversacion(uuid, bigint, int) to authenticated;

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
    and public.son_conexion(m.a_id, m.de_id) and public.puede_ver(m.a_id, m.de_id)
  group by m.de_id;
$$;
revoke all on function public.sin_leer() from public, anon;
grant execute on function public.sin_leer() to authenticated;

-- ---------------------------------------------------------------------------
-- Denunciar un mensaje: guarda copia del texto para moderación
-- ---------------------------------------------------------------------------
alter table public.denuncias
  add column mensaje_id bigint,
  add column texto_denunciado text check (texto_denunciado is null or char_length(texto_denunciado) <= 1000);

create or replace function public.denunciar_mensaje(p_mensaje bigint, p_motivo text, p_detalle text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  m public.mensajes;
begin
  select * into m from public.mensajes where id = p_mensaje;
  -- Solo quien lo recibió puede denunciarlo.
  if m.id is null or m.a_id <> yo then
    raise exception 'No puedes denunciar ese mensaje' using errcode = 'insufficient_privilege';
  end if;
  insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle, mensaje_id, texto_denunciado)
  values (yo, m.de_id, p_motivo, left(coalesce(p_detalle, ''), 500), m.id, m.texto);
end;
$$;
revoke all on function public.denunciar_mensaje(bigint, text, text) from public, anon;
grant execute on function public.denunciar_mensaje(bigint, text, text) to authenticated;

-- La cola de moderación muestra también el texto denunciado.
drop function if exists public.denuncias_pendientes();
create function public.denuncias_pendientes()
returns table (id bigint, denunciado_id uuid, usuario text, motivo text, detalle text,
               texto_denunciado text, creado_en timestamptz, total_abiertas bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.denunciado_id, p.usuario, d.motivo, d.detalle, d.texto_denunciado, d.creado_en,
         count(*) over (partition by d.denunciado_id)
  from public.denuncias d
  left join public.perfiles p on p.id = d.denunciado_id
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
  order by (d.motivo = 'menor') desc, d.creado_en;
$$;
revoke all on function public.denuncias_pendientes() from public, anon;
grant execute on function public.denuncias_pendientes() to authenticated;

-- Retención: los mensajes se borran 30 días después de que la conexión deje de
-- estar vigente (minimización). Lo ejecuta una tarea programada (pg_cron) o el
-- propio usuario al borrar la cuenta (cascada).
create or replace function public.purgar_mensajes_antiguos()
returns int
language sql
security definer
set search_path = ''
as $$
  with borrados as (
    delete from public.mensajes m
    where m.creado_en < now() - interval '30 days'
      and not public.son_conexion(m.de_id, m.a_id)
    returning 1
  )
  select count(*)::int from borrados;
$$;
revoke all on function public.purgar_mensajes_antiguos() from public, anon, authenticated;

-- La exportación RGPD incluye los mensajes enviados (los recibidos son
-- también de la otra persona; se pueden ver en la app).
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
      select jsonb_agg(jsonb_build_object('motivo', d.motivo, 'detalle', d.detalle, 'estado', d.estado, 'creado_en', d.creado_en))
      from public.denuncias d where d.denunciante_id = (select auth.uid())
    ), '[]'::jsonb),
    'decisiones', coalesce((
      select jsonb_agg(jsonb_build_object('sobre', i.a_id, 'tipo', i.tipo, 'creado_en', i.creado_en))
      from public.interacciones i where i.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('a', m.a_id, 'texto', m.texto, 'creado_en', m.creado_en) order by m.id)
      from public.mensajes m where m.de_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
