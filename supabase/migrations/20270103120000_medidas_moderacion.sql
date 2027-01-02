-- =============================================================================
-- Explicar cada medida de moderación y poder reclamar
--   * Cuando se oculta un perfil o unas fotos, queda anotado qué, por qué motivo
--     general, desde cuándo y si ya lo ha decidido una persona.
--   * Quien lo sufre lo ve en la app y puede reclamar una vez cada decisión
--     (Reglamento de Servicios Digitales, art. 17). Nunca se le dice quién denunció.
--   * Quien denuncia puede ver si ya se ha revisado (art. 16.5).
--   * Arregla dos casos en los que un perfil se quedaba oculto sin que nadie lo
--     hubiera decidido: con una denuncia confirmada antigua, y si quien denunció
--     borraba su cuenta.
-- =============================================================================

create table public.medidas_moderacion (
  id             bigint generated always as identity primary key,
  usuario_id     uuid not null references auth.users (id) on delete cascade,
  tipo           text not null check (tipo in ('perfil', 'fotos')),
  motivo         text not null default 'otro' check (motivo in ('menor', 'acoso', 'contenido_sexual', 'suplantacion',
                                                                'spam', 'peligro', 'otro', 'cuenta_anterior')),
  -- provisional: automática, sin decidir. firme: la ha decidido una persona.
  estado         text not null default 'provisional' check (estado in ('provisional', 'firme', 'levantada')),
  creado_en      timestamptz not null default now(),
  decidida_en    timestamptz,
  decidida_por   uuid references auth.users (id) on delete set null,
  recurso_texto  text check (char_length(recurso_texto) between 1 and 1000),
  recurso_en     timestamptz,
  recurso_estado text check (recurso_estado in ('pendiente', 'aceptado', 'rechazado')),
  recurso_avisado boolean not null default false,
  respuesta      text check (char_length(respuesta) <= 1000),
  vista_en       timestamptz
);
create index medidas_usuario on public.medidas_moderacion (usuario_id, tipo, estado);
create index medidas_decidida_por on public.medidas_moderacion (decidida_por) where decidida_por is not null;
create index medidas_recursos on public.medidas_moderacion (recurso_en) where recurso_estado = 'pendiente';
create unique index medidas_una_provisional on public.medidas_moderacion (usuario_id, tipo) where estado = 'provisional';
alter table public.medidas_moderacion enable row level security;
revoke all on public.medidas_moderacion from public, anon, authenticated;

-- La hora a la que se oculta un perfil es la de la denuncia: que no se vea en
-- la fecha del perfil, porque ayudaría a adivinar quién la puso.
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ignorar constant text[] := array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en',
                                   'aviso_mensajes', 'aviso_grupos', 'aviso_conexiones', 'aviso_actividad',
                                   'verificado', 'verificado_foto', 'fechas_cambiadas_dia',
                                   'cerca_ruta', 'cerca_zona', 'cerca_en', 'cerca_ventana', 'cerca_cambios',
                                   'oculto_por_moderacion'];
begin
  if (to_jsonb(new) - ignorar) is distinct from (to_jsonb(old) - ignorar) then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

-- Perfiles que ya estaban ocultos. Suspender siempre veta el email, así que solo
-- es «firme» con una denuncia confirmada y el email vetado. Lo demás, provisional:
-- si no le queda ninguna denuncia abierta, sale en la cola para que alguien decida.
insert into public.medidas_moderacion (usuario_id, tipo, motivo, estado, creado_en, decidida_en)
select p.id, 'perfil',
       case when v.vetada and c.id is null then 'cuenta_anterior' else coalesce(case when v.vetada then c.motivo end, a.motivo, 'otro') end,
       case when v.vetada and c.id is not null then 'firme' else 'provisional' end,
       coalesce(case when v.vetada then c.creado_en end, a.creado_en, now()),
       case when v.vetada and c.id is not null then coalesce(c.revisado_en, now()) end
from public.perfiles p
cross join lateral (select exists (select 1 from public.cuentas_vetadas x where x.huella = public.huella_email(p.id)) as vetada) v
left join lateral (select d.id, d.motivo, d.creado_en, d.revisado_en from public.denuncias d
                   where d.denunciado_id = p.id and d.estado = 'confirmada' order by d.id desc limit 1) c on true
left join lateral (select d.motivo, d.creado_en from public.denuncias d
                   where d.denunciado_id = p.id and d.estado = 'pendiente'
                   order by (d.motivo = 'menor') desc, d.id desc limit 1) a on true
where p.oculto_por_moderacion;
insert into public.medidas_moderacion (usuario_id, tipo, motivo, creado_en)
select r.denunciado_id, 'fotos', 'contenido_sexual', min(r.creado_en) from public.fotos_denunciadas r
where r.oculta and r.estado = 'pendiente' and r.denunciado_id is not null group by r.denunciado_id;

-- ---------------------------------------------------------------------------
-- Anotar cada medida
-- ---------------------------------------------------------------------------
create function public.medida_firme(u uuid, p_tipo text, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lo que hubiera reclamado era sobre lo provisional: contra la decisión puede
  -- reclamar otra vez. Lo que escribió se conserva hasta entonces.
  update public.medidas_moderacion
  set estado = 'firme', motivo = p_motivo, decidida_en = now(), decidida_por = (select auth.uid()), vista_en = null,
      recurso_en = null, recurso_estado = null, recurso_avisado = false
  where usuario_id = u and tipo = p_tipo and estado = 'provisional';
  if not found and not exists (
    select 1 from public.medidas_moderacion
    where usuario_id = u and tipo = p_tipo and estado = 'firme' and (p_tipo = 'perfil' or decidida_en = now())
  ) then
    insert into public.medidas_moderacion (usuario_id, tipo, motivo, estado, decidida_en, decidida_por)
    values (u, p_tipo, p_motivo, 'firme', now(), (select auth.uid()));
  end if;
end;
$$;
revoke all on function public.medida_firme(uuid, text, text) from public, anon, authenticated;

create function public.al_cambiar_ocultacion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.oculto_por_moderacion and (tg_op = 'INSERT' or not old.oculto_por_moderacion) then
    insert into public.medidas_moderacion (usuario_id, tipo, motivo)
    values (new.id, 'perfil', case when tg_op = 'INSERT' then 'cuenta_anterior' else 'otro' end)
    on conflict do nothing;
  elsif tg_op = 'UPDATE' and old.oculto_por_moderacion and not new.oculto_por_moderacion then
    update public.medidas_moderacion
    set estado = 'levantada', decidida_en = now(), decidida_por = (select auth.uid()), vista_en = null,
        recurso_estado = case when recurso_estado = 'pendiente' then 'aceptado' else recurso_estado end
    where usuario_id = new.id and tipo = 'perfil' and estado <> 'levantada';
  end if;
  return null;
end;
$$;
revoke all on function public.al_cambiar_ocultacion() from public, anon, authenticated;
create trigger perfiles_medidas after insert or update of oculto_por_moderacion on public.perfiles
  for each row execute function public.al_cambiar_ocultacion();

-- El motivo lo pone la denuncia que ha hecho que se oculte.
create function public.motivo_de_medida()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.medidas_moderacion set motivo = new.motivo
  where usuario_id = new.denunciado_id and tipo = 'perfil' and estado = 'provisional'
    and motivo = 'otro' and creado_en = now();
  return null;
end;
$$;
revoke all on function public.motivo_de_medida() from public, anon, authenticated;
create trigger denuncias_motivo_medida after insert on public.denuncias
  for each row execute function public.motivo_de_medida();

create function public.al_cambiar_fotos_denunciadas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.denunciado_id is null then
    return null;
  end if;
  if tg_op = 'INSERT' then
    if new.oculta then
      insert into public.medidas_moderacion (usuario_id, tipo, motivo)
      values (new.denunciado_id, 'fotos', 'contenido_sexual') on conflict do nothing;
    end if;
  elsif old.estado = 'pendiente' and new.estado = 'confirmada' then
    perform public.medida_firme(new.denunciado_id, 'fotos', 'contenido_sexual');
  elsif old.estado = 'pendiente' and new.estado <> 'pendiente' and not exists (
    select 1 from public.fotos_denunciadas r
    where r.denunciado_id = new.denunciado_id and r.oculta and r.estado = 'pendiente'
  ) then
    update public.medidas_moderacion
    set estado = 'levantada', decidida_en = now(), decidida_por = (select auth.uid()), vista_en = null,
        recurso_estado = case when recurso_estado = 'pendiente' then 'aceptado' else recurso_estado end
    where usuario_id = new.denunciado_id and tipo = 'fotos' and estado = 'provisional';
  end if;
  return null;
end;
$$;
revoke all on function public.al_cambiar_fotos_denunciadas() from public, anon, authenticated;
create trigger fotos_denunciadas_medidas after insert or update of estado on public.fotos_denunciadas
  for each row execute function public.al_cambiar_fotos_denunciadas();

create or replace function public.moderar_denuncia(p_id bigint, p_estado text, p_suspender boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.denuncias;
begin
  if not public.es_moderador((select auth.uid())) then
    raise exception 'Solo para moderadores' using errcode = 'insufficient_privilege';
  end if;
  if p_estado not in ('confirmada', 'descartada') then
    raise exception 'Estado no válido' using errcode = 'check_violation';
  end if;
  if exists (select 1 from public.denuncias where id = p_id and denunciado_id = (select auth.uid())) then
    raise exception 'No puedes resolver una denuncia contra ti' using errcode = 'insufficient_privilege';
  end if;

  update public.denuncias set estado = p_estado, revisado_en = now()
  where id = p_id and estado = 'pendiente' returning * into d;
  if d.id is null then
    raise exception 'La denuncia no existe o ya está resuelta' using errcode = 'no_data_found';
  end if;

  perform public.resolver_fotos_denunciadas(d.id, p_estado);

  if d.denunciado_id is null then
    return;
  end if;
  -- Si otra denuncia mantiene ocultas más fotos, eso también se explica.
  insert into public.medidas_moderacion (usuario_id, tipo, motivo, creado_en)
  select d.denunciado_id, 'fotos', 'contenido_sexual', min(r.creado_en) from public.fotos_denunciadas r
  where r.denunciado_id = d.denunciado_id and r.oculta and r.estado = 'pendiente' having count(*) > 0
  on conflict do nothing;

  if p_estado = 'confirmada' and p_suspender then
    update public.perfiles set oculto_por_moderacion = true where id = d.denunciado_id;
    perform public.vetar_cuenta(d.denunciado_id);
    perform public.medida_firme(d.denunciado_id, 'perfil', d.motivo);
  elsif p_estado = 'confirmada' and d.motivo = 'menor' and exists (
    select 1 from public.perfiles where id = d.denunciado_id and oculto_por_moderacion
  ) then
    -- Confirmado que puede ser menor: sigue oculto.
    perform public.medida_firme(d.denunciado_id, 'perfil', d.motivo);
  elsif not exists (
    select 1 from public.denuncias where denunciado_id = d.denunciado_id and estado = 'pendiente'
  ) and not exists (
    -- Lo decidido por una persona, o el email de una cuenta cerrada, no se levanta solo.
    select 1 from public.medidas_moderacion m
    where m.usuario_id = d.denunciado_id and m.tipo = 'perfil'
      and (m.estado = 'firme' or (m.estado = 'provisional' and m.motivo = 'cuenta_anterior')
        -- Ni un posible menor cuya denuncia no ha llegado a revisar nadie.
        or (m.estado = 'provisional' and m.motivo = 'menor' and not exists (
          select 1 from public.denuncias x
          where x.denunciado_id = m.usuario_id and x.motivo = 'menor' and x.estado <> 'pendiente' and x.creado_en >= m.creado_en)))
  ) then
    update public.perfiles set oculto_por_moderacion = false where id = d.denunciado_id and oculto_por_moderacion;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lo que ve quien la sufre
-- ---------------------------------------------------------------------------
create function public.mis_medidas()
returns table (id bigint, tipo text, motivo text, estado text, desde date, recurso_estado text, respuesta text)
language sql
stable
security definer
set search_path = ''
as $$
  -- Solo el día: la hora ayudaría a adivinar quién denunció.
  select m.id, m.tipo, m.motivo, m.estado, coalesce(m.decidida_en, m.creado_en)::date, m.recurso_estado, m.respuesta
  from public.medidas_moderacion m
  where m.usuario_id = (select auth.uid())
    and (m.estado = 'provisional'
      or (m.estado = 'firme' and (m.tipo = 'perfil' or m.vista_en is null or m.recurso_estado = 'pendiente'))
      or (m.estado = 'levantada' and m.recurso_en is not null and m.vista_en is null))
  order by m.id desc limit 10;
$$;
revoke all on function public.mis_medidas() from public, anon;
grant execute on function public.mis_medidas() to authenticated;

create function public.reclamar_medida(p_id bigint, p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(p_texto, ''));
begin
  if char_length(v_texto) not between 1 and 1000 then
    raise exception 'Escribe entre 1 y 1000 caracteres' using errcode = 'check_violation';
  end if;
  update public.medidas_moderacion
  set recurso_texto = v_texto, recurso_en = now(), recurso_estado = 'pendiente'
  where id = p_id and usuario_id = (select auth.uid()) and estado <> 'levantada' and recurso_en is null
    and coalesce(decidida_en, creado_en) > now() - interval '6 months';
  if not found then
    raise exception 'Esta decisión no se puede reclamar' using errcode = 'no_data_found';
  end if;
end;
$$;
revoke all on function public.reclamar_medida(bigint, text) from public, anon;
grant execute on function public.reclamar_medida(bigint, text) to authenticated;

create function public.medida_entendida(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.medidas_moderacion set vista_en = now()
  where id = p_id and usuario_id = (select auth.uid()) and estado <> 'provisional';
$$;
revoke all on function public.medida_entendida(bigint) from public, anon;
grant execute on function public.medida_entendida(bigint) to authenticated;

-- Lo que ve quien denunció: si ya se ha revisado, sin decir nada de la otra persona.
create function public.mis_denuncias()
returns table (id bigint, motivo text, creado_en timestamptz, estado text, revisado_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.motivo, d.creado_en, d.estado, d.revisado_en from public.denuncias d
  where d.denunciante_id = (select auth.uid())
    and (d.estado = 'pendiente' or d.revisado_en > now() - interval '90 days')
  order by d.id desc limit 20;
$$;
revoke all on function public.mis_denuncias() from public, anon;
grant execute on function public.mis_denuncias() to authenticated;

-- ---------------------------------------------------------------------------
-- Lo que ve quien modera: reclamaciones, y perfiles ocultos sin nada que los explique
-- ---------------------------------------------------------------------------
create function public.reclamaciones_pendientes()
returns table (id bigint, usuario_id uuid, usuario text, tipo text, motivo text, estado text, desde timestamptz,
               texto text, con_denuncia boolean, decidi_yo boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.usuario_id, p.usuario, m.tipo, m.motivo, m.estado, coalesce(m.recurso_en, m.creado_en),
         m.recurso_texto, x.con_denuncia, coalesce(m.decidida_por = (select auth.uid()), false)
  from public.medidas_moderacion m
  left join public.perfiles p on p.id = m.usuario_id
  cross join lateral (
    select m.estado = 'provisional' and exists (
      select 1 from public.denuncias d where d.denunciado_id = m.usuario_id and d.estado = 'pendiente') as con_denuncia
  ) x
  where public.es_moderador((select auth.uid())) and m.usuario_id <> (select auth.uid())
    and (m.recurso_estado = 'pendiente' or (m.tipo = 'perfil' and m.estado = 'provisional' and not x.con_denuncia))
  order by coalesce(m.recurso_en, m.creado_en) limit 100;
$$;
revoke all on function public.reclamaciones_pendientes() from public, anon;
grant execute on function public.reclamaciones_pendientes() to authenticated;

create function public.resolver_medida(p_id bigint, p_mantener boolean, p_respuesta text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.medidas_moderacion;
  v_respuesta text := nullif(left(btrim(coalesce(p_respuesta, '')), 1000), '');
begin
  if not public.es_moderador((select auth.uid())) then
    raise exception 'Solo para moderadores' using errcode = 'insufficient_privilege';
  end if;
  select * into m from public.medidas_moderacion where id = p_id for update;
  if m.id is null or p_mantener is null or m.estado = 'levantada'
     or (m.estado = 'firme' and m.recurso_estado is distinct from 'pendiente') then
    raise exception 'No hay nada que resolver' using errcode = 'no_data_found';
  end if;
  if m.usuario_id = (select auth.uid()) then
    raise exception 'No puedes resolver lo tuyo' using errcode = 'insufficient_privilege';
  end if;
  -- Lo provisional con una denuncia abierta se decide en la denuncia, con sus pruebas delante.
  if m.estado = 'provisional' and (m.tipo = 'fotos' or exists (
    select 1 from public.denuncias d where d.denunciado_id = m.usuario_id and d.estado = 'pendiente')) then
    raise exception 'Decide antes la denuncia' using errcode = 'P0001';
  end if;

  if p_mantener then
    update public.medidas_moderacion
    set estado = 'firme', decidida_en = now(), decidida_por = (select auth.uid()), vista_en = null, respuesta = v_respuesta,
        recurso_estado = case when recurso_estado = 'pendiente' then 'rechazado' else recurso_estado end
    where id = p_id;
  else
    if m.tipo = 'perfil' then
      delete from public.cuentas_vetadas where huella = public.huella_email(m.usuario_id);
      update public.perfiles set oculto_por_moderacion = false where id = m.usuario_id;
    end if;
    update public.medidas_moderacion
    set estado = 'levantada', decidida_en = now(), decidida_por = (select auth.uid()), vista_en = null, respuesta = v_respuesta,
        recurso_estado = case when recurso_en is not null then 'aceptado' end
    where id = p_id;
  end if;
end;
$$;
revoke all on function public.resolver_medida(bigint, boolean, text) from public, anon;
grant execute on function public.resolver_medida(bigint, boolean, text) to authenticated;

create or replace function public.denuncias_por_revisar()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.es_moderador((select auth.uid())) then
    (select count(*) from public.denuncias d
     where d.estado = 'pendiente' and d.denunciado_id is distinct from (select auth.uid()))
    + (select count(*) from public.reclamaciones_pendientes())
  else 0 end::int;
$$;

-- Avisar a quien modera de una reclamación (la llama «avisar» con la sesión de quien reclama).
create function public.preparar_aviso_reclamacion(p_de uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  quienes uuid[];
  v_correos jsonb := '[]'::jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('avisos-denuncias'));
  update public.medidas_moderacion set recurso_avisado = true
  where usuario_id = p_de and recurso_estado = 'pendiente' and not recurso_avisado;
  if not found then
    return null;
  end if;
  select array_agg(m.usuario_id) into quienes from public.moderadores m where m.usuario_id <> p_de;
  delete from public.correos_moderacion where creado_en < now() - interval '1 day';
  -- Tope propio, para no quitarle correos a las denuncias.
  if (select coalesce(sum(c.cuantos), 0) from public.correos_moderacion c where c.tipo = 'reclamacion') < 6 then
    select coalesce(jsonb_agg(u.email), '[]'::jsonb) into v_correos
    from auth.users u join public.moderadores m on m.usuario_id = u.id
    where m.aviso_correo and u.id = any (quienes) and u.email is not null;
    insert into public.correos_moderacion (tipo, cuantos) values ('reclamacion', jsonb_array_length(v_correos));
  end if;
  return jsonb_build_object(
    'correos', v_correos,
    'dispositivos', coalesce((
      select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
      from public.suscripciones_push s where s.usuario_id = any (quienes)
    ), '[]'::jsonb));
end;
$$;
revoke all on function public.preparar_aviso_reclamacion(uuid) from public, anon, authenticated;
grant execute on function public.preparar_aviso_reclamacion(uuid) to service_role;

-- Un año después de resolverse se borra lo levantado y el texto de las reclamaciones.
create function public.purgar_medidas()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.medidas_moderacion where estado = 'levantada' and decidida_en < now() - interval '365 days';
  update public.medidas_moderacion set recurso_texto = null
  where recurso_texto is not null and recurso_estado is distinct from 'pendiente' and decidida_en < now() - interval '365 days';
$$;
revoke all on function public.purgar_medidas() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-medidas', '7 4 * * *', 'select public.purgar_medidas()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: programa purgar_medidas() de otra forma (%).', sqlerrm;
end $$;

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
    'mas_fotos', coalesce((
      select jsonb_agg(jsonb_build_object('orden', f.orden, 'foto', f.foto_path, 'creada', f.creado_en) order by f.orden)
      from public.perfil_fotos f where f.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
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
      select jsonb_agg(jsonb_build_object('sobre', i.a_id, 'tipo', i.tipo, 'creado_en', i.creado_en,
                                          'puede_verlo', i.se_ensena, 'no_volver_a_ensenarme_su_globo', i.sin_globo))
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
                                          'presentacion', nullif(m.presentacion, ''),
                                          'descripcion', case when g.creador_id = m.usuario_id then g.descripcion end,
                                          'foto', case when g.creador_id = m.usuario_id then g.foto_path end))
      from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id
      where m.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_grupo_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'texto', x.texto, 'creado_en', x.creado_en) order by x.id)
      from public.grupo_mensajes x join public.grupos g on g.id = x.grupo_id
      where x.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'gastos_grupo', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'tipo', x.tipo,
          'concepto', case when x.creado_por = c.usuario_id then x.concepto end,
          'importe_centimos', x.centimos, 'pague_yo', x.paga = c.id, 'lo_apunte_yo', coalesce(x.creado_por = c.usuario_id, false),
          'mi_parte_centimos', coalesce(p.centimos, 0), 'quitado', x.anulado_en is not null,
          'lo_quite_yo', coalesce(x.anulado_por = c.usuario_id, false), 'fecha', x.creado_en) order by x.id)
      from public.grupo_cuentas c
      join public.grupos g on g.id = c.grupo_id
      join public.grupo_gastos x on x.grupo_id = c.grupo_id
      left join public.grupo_gasto_partes p on p.gasto_id = x.id and p.cuenta_id = c.id
      where c.usuario_id = (select auth.uid()) and (x.paga = c.id or p.cuenta_id is not null or x.creado_por = c.usuario_id or x.anulado_por = c.usuario_id)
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
    -- Grupos a los que dijiste «no» en Descubre (sin el nombre si ahora es privado).
    'grupos_descartados', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', case when not g.privado then g.nombre end, 'creado_en', d.creado_en) order by d.creado_en)
      from public.grupos_descartados d join public.grupos g on g.id = d.grupo_id
      where d.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    -- Horas de tus últimas solicitudes de plaza (solo para el límite diario; duran 2 días).
    'solicitudes_plaza', coalesce((
      select jsonb_agg(s.creado_en order by s.creado_en)
      from public.solicitudes_grupo_hechas s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    -- Invitaciones a grupos que te han hecho y las que has hecho tú.
    'invitaciones_grupo_recibidas', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'rechazada', i.rechazada, 'creado_en', i.creado_en) order by i.creado_en)
      from public.grupo_invitados i join public.grupos g on g.id = i.grupo_id
      where i.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'invitaciones_grupo_hechas', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'a', i.usuario_id, 'creado_en', i.creado_en) order by i.creado_en)
      from public.grupo_invitados i join public.grupos g on g.id = i.grupo_id
      where i.invitado_por = (select auth.uid())
    ), '[]'::jsonb),
    -- Caminos anteriores que guardaste al preparar otro.
    'caminos_hechos', coalesce((
      select jsonb_agg(jsonb_build_object('ruta', c.ruta_id, 'desde_etapa', c.desde, 'fecha_inicio', c.fecha_inicio,
                                          'dias', c.dias, 'etapas', c.etapas, 'creado_en', c.creado_en) order by c.id)
      from public.caminos_hechos c where c.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    -- Lo que moderación ha ocultado o quitado (solo el día: la hora delataría a quien denunció), y tus reclamaciones.
    'medidas_moderacion', coalesce((
      select jsonb_agg(jsonb_build_object('que', m.tipo, 'motivo', m.motivo, 'estado', m.estado, 'desde', m.creado_en::date,
                                          'decidida', m.decidida_en::date, 'reclamacion', m.recurso_texto, 'reclamada', m.recurso_en,
                                          'resultado', m.recurso_estado, 'respuesta', m.respuesta) order by m.id)
      from public.medidas_moderacion m where m.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'moderacion', (select jsonb_build_object('desde', m.creado_en, 'aviso_correo', m.aviso_correo)
                   from public.moderadores m where m.usuario_id = (select auth.uid())),
    -- Opiniones que has enviado al equipo.
    'opiniones', coalesce((
      select jsonb_agg(jsonb_build_object('texto', o.texto, 'creado_en', o.creado_en) order by o.id)
      from public.opiniones o where o.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
