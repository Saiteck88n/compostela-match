-- Fechas y caducidad de los grupos.
--
--   * Quien organiza pone y cambia el inicio y el fin previsto.
--   * El grupo caduca un mes después del fin: tres meses más se puede leer (y
--     denunciar), y luego se borra.
--   * Activo o inactivo: terminado el viaje y un mes sin mensajes, inactivo.
--   * En Descubre solo salen grupos cuyo viaje no ha terminado, con filtro por fechas.

alter table public.grupos drop constraint grupos_dias_check;
alter table public.grupos add constraint grupos_dias_check check (dias between 1 and 90);

-- Último día previsto del viaje (null: sin fecha).
create or replace function public.fin_grupo(g public.grupos)
returns date
language sql
stable
set search_path = ''
as $$
  select g.fecha_inicio + g.dias - 1;
$$;
revoke all on function public.fin_grupo(public.grupos) from public, anon, authenticated;

-- Último día en que se puede escribir en el grupo.
create or replace function public.caduca_grupo(g public.grupos)
returns date
language sql
stable
set search_path = ''
as $$
  select (g.fecha_inicio + g.dias - 1 + interval '1 month')::date;
$$;
revoke all on function public.caduca_grupo(public.grupos) from public, anon, authenticated;

-- ¿Sigue funcionando el grupo? (chat, quedadas, invitaciones)
create or replace function public.grupo_vigente(g public.grupos)
returns boolean
language sql
stable
set search_path = ''
as $$
  select g.id is not null and (g.fecha_inicio is null or public.caduca_grupo(g) >= current_date);
$$;
revoke all on function public.grupo_vigente(public.grupos) from public, anon, authenticated;

-- ¿Su viaje aún no ha terminado? (Descubre, pedir plaza y límite de grupos)
-- Por semanas: que un grupo deje de salir no revela el día exacto del fin.
create or replace function public.grupo_abierto(g public.grupos)
returns boolean
language sql
stable
set search_path = ''
as $$
  select g.id is not null and (g.fecha_inicio is null
    or date_trunc('week', public.fin_grupo(g))::date + 7 > current_date);
$$;
revoke all on function public.grupo_abierto(public.grupos) from public, anon, authenticated;

-- Inactivo: viaje terminado y más de un mes sin mensajes, o caducado.
create or replace function public.grupo_activo(g public.grupos)
returns boolean
language sql
stable
set search_path = ''
as $$
  select public.grupo_abierto(g) or (public.grupo_vigente(g) and exists (
    select 1 from public.grupo_mensajes m where m.grupo_id = g.id and m.creado_en > now() - interval '1 month'));
$$;
revoke all on function public.grupo_activo(public.grupos) from public, anon, authenticated;

-- Leer el chat (también caducado, hasta que se borra).
create function public.puede_leer_grupo(p_grupo bigint, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.puede_participar(u) and public.es_miembro(p_grupo, u);
$$;
revoke all on function public.puede_leer_grupo(bigint, uuid) from public, anon, authenticated;

create or replace function public.conversacion_grupo(p_grupo bigint, p_antes_de bigint default null, p_limite int default 50)
returns table (id bigint, mio boolean, autor_id uuid, autor text, texto text, creado_en timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if not public.puede_leer_grupo(p_grupo, yo) then
    raise exception 'Ya no estás en este grupo' using errcode = 'insufficient_privilege';
  end if;
  return query
    select x.id, x.de_id = yo, x.de_id, coalesce(p.usuario, 'Peregrino'), x.texto, x.creado_en
    from public.grupo_mensajes x
    left join public.perfiles p on p.id = x.de_id
    where x.grupo_id = p_grupo
      and (p_antes_de is null or x.id < p_antes_de)
      and (x.de_id = yo or (
            not public.hay_bloqueo(yo, x.de_id)
            and coalesce(not p.oculto_por_moderacion, true)))
    order by x.id desc
    limit least(greatest(coalesce(p_limite, 50), 1), 100);
end;
$$;

create or replace function public.denunciar_mensaje_grupo(p_mensaje bigint, p_motivo text, p_detalle text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  m public.grupo_mensajes;
  abierta bigint;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  select * into m from public.grupo_mensajes where id = p_mensaje;
  -- Solo se denuncia lo que se puede ver en el chat (mismas reglas que
  -- conversacion_grupo): nada de leer mensajes ocultos a través de denuncias.
  if m.id is null or m.de_id = yo or not public.puede_leer_grupo(m.grupo_id, yo)
     or public.hay_bloqueo(yo, m.de_id)
     or exists (select 1 from public.perfiles p where p.id = m.de_id and p.oculto_por_moderacion) then
    raise exception 'No puedes denunciar ese mensaje' using errcode = 'insufficient_privilege';
  end if;

  select d.id into abierta from public.denuncias d
  where d.denunciante_id = yo and d.denunciado_id = m.de_id and d.estado = 'pendiente';

  if abierta is null then
    insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle, mensaje_id, mensaje_origen, texto_denunciado)
    values (yo, m.de_id, p_motivo, left(coalesce(p_detalle, ''), 500), m.id, 'grupo', m.texto);
  else
    if (select count(*) from public.denuncia_mensajes where denuncia_id = abierta) >= 20 then
      raise exception 'Ya has aportado muchas pruebas a esta denuncia.' using errcode = 'P0001';
    end if;
    insert into public.denuncia_mensajes (denuncia_id, origen, mensaje_id, texto)
    values (abierta, 'grupo', m.id, m.texto)
    on conflict do nothing;
  end if;
end;
$$;

create or replace function public.denunciar_grupo(p_grupo bigint, p_motivo text, p_detalle text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
  v_texto text;
  abierta bigint;
begin
  select * into g from public.grupos where id = p_grupo;
  if yo is null or g.id is null or g.creador_id = yo or not public.puede_leer_grupo(p_grupo, yo) then
    raise exception 'No puedes denunciar ese grupo' using errcode = 'insufficient_privilege';
  end if;
  v_texto := g.nombre || case when g.descripcion <> '' then ': ' || g.descripcion else '' end;

  select d.id into abierta from public.denuncias d
  where d.denunciante_id = yo and d.denunciado_id = g.creador_id and d.estado = 'pendiente';
  if abierta is null then
    insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle, texto_denunciado, grupo_id, foto_path)
    values (yo, g.creador_id, p_motivo, left(coalesce(p_detalle, ''), 500), v_texto, g.id, g.foto_path);
  else
    if (select count(*) from public.denuncia_mensajes where denuncia_id = abierta) >= 20 then
      raise exception 'Ya has aportado muchas pruebas a esta denuncia.' using errcode = 'P0001';
    end if;
    update public.denuncias set grupo_id = g.id, foto_path = g.foto_path where id = abierta;
    insert into public.denuncia_mensajes (denuncia_id, origen, mensaje_id, texto)
    values (abierta, 'ficha', g.id, v_texto)
    on conflict do nothing;
  end if;
end;
$$;

create or replace function public.fotos_grupos_visibles(p_ids bigint[])
returns table (id bigint, foto_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.foto_path
  from public.grupos g
  where g.id = any (p_ids[1:50])
    and g.foto_path is not null
    and (
      (public.puede_leer_grupo(g.id, (select auth.uid()))
       and public.puede_participar(g.creador_id)
       and not public.hay_bloqueo((select auth.uid()), g.creador_id))
      or (public.es_moderador((select auth.uid()))
          and exists (select 1 from public.denuncias d where d.grupo_id = g.id and d.estado = 'pendiente'
                        -- Solo la foto denunciada y de la persona denunciada, no la que haya después.
                        and d.denunciado_id = g.creador_id and d.foto_path = g.foto_path))
    );
$$;

-- Pedir plaza y descartar: solo viajes sin terminar. Solicitudes: hasta que caduca.
create or replace function public.solicitar_unirse(p_grupo bigint, p_presentacion text default '', p_ficha boolean default false)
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
  -- Mismo error para "no existe", "privado", "bloqueo" o "rechazado": no se puede
  -- deducir nada de quién está dentro. La ruta no limita (quien organiza decide).
  if g.id is null or g.privado or actual = 'rechazado' or not public.grupo_abierto(g)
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
  insert into public.grupo_miembros (grupo_id, usuario_id, estado, presentacion, ficha)
  values (p_grupo, yo, 'pendiente', btrim(coalesce(p_presentacion, '')), coalesce(p_ficha, false));
end;
$$;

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
  -- Solo grupos que podrías ver en Descubre: así no sirve para sondear ids.
  insert into public.grupos_descartados (usuario_id, grupo_id)
  select yo, g.id from public.grupos g
  where g.id = p_grupo
    and public.grupo_abierto(g)
    and not g.privado
    and public.puede_participar(g.creador_id)
    and not public.bloqueo_en_grupo(g.id, yo)
  on conflict do nothing;
exception
  -- El grupo se ha borrado justo ahora: no hay nada que descartar.
  when foreign_key_violation then null;
end;
$$;

create or replace function public.solicitudes_grupo(p_grupo bigint)
returns table (
  usuario_id           uuid,
  usuario              text,
  edad_tramo           text,
  descripcion          text,
  idiomas              text[],
  modo                 text,
  ritmo                text,
  semanas_coincidencia int,
  creado_en            timestamptz,
  presentacion         text,
  ruta_id              text,
  etapa                int,
  semana_inicio        date,    -- el lunes: el día exacto solo entre conexiones
  paradas              text[],
  alojamiento          text,
  sociabilidad         text,
  madrugar             text,
  verificado           boolean,
  en_yagora_desde      date     -- solo el mes
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, public.tramo_edad(p.edad), p.descripcion, p.idiomas, p.modo, p.ritmo,
         public.semanas_coincidencia(g.fecha_inicio, g.dias, p.fecha_inicio, p.dias), m.creado_en,
         m.presentacion,
         case when m.ficha then p.ruta_id end,
         case when m.ficha then p.etapa::int end,
         case when m.ficha then date_trunc('week', p.fecha_inicio)::date end,
         case when m.ficha then p.paradas end,
         case when m.ficha then p.alojamiento end,
         case when m.ficha then p.sociabilidad end,
         case when m.ficha then p.madrugar end,
         case when m.ficha then p.verificado and public.sigue_verificado(p.id) end,
         case when m.ficha then date_trunc('month', p.creado_en)::date end
  from public.grupos g
  join public.grupo_miembros m on m.grupo_id = g.id and m.estado = 'pendiente'
  join public.perfiles p on p.id = m.usuario_id
  where g.id = p_grupo
    and g.creador_id = (select auth.uid())
    and public.grupo_vigente(g)
    and public.puede_participar(g.creador_id)
    and public.puede_ver(g.creador_id, p.id)
    -- Con un bloqueo con alguien de dentro, la solicitud no se ve (como si
    -- se hubiera retirado): no revela bloqueos entre terceros.
    and not public.bloqueo_en_grupo(g.id, p.id)
  order by m.creado_en;
$$;

drop function public.crear_grupo(text, text, text, text, date, int, text, int, boolean);
create function public.crear_grupo(
  p_nombre text, p_descripcion text, p_modo text, p_ritmo text, p_fecha date, p_plazas int,
  p_ruta text default null, p_etapa int default null, p_privado boolean default false,
  p_fin date default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  nombre text := regexp_replace(public.limpiar_mensaje(p_nombre), '\s+', ' ', 'g');
  descripcion text := public.limpiar_mensaje(p_descripcion);
  mio public.perfiles;
  nuevo bigint;
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil y hazlo visible para crear grupos' using errcode = 'insufficient_privilege';
  end if;
  if char_length(nombre) = 0 or char_length(nombre) > 40 or char_length(descripcion) > 240
     or p_modo not in ('pie', 'bici') or p_ritmo not in ('tranquilo', 'moderado', 'rapido')
     or p_plazas is null or p_plazas not between 2 and 10
     or (p_ruta is not null and (char_length(p_ruta) > 40 or p_ruta !~ '^[a-z]+(-[a-z]+)*$'))
     or (p_etapa is not null and p_etapa not between 1 and 200)
     or (p_fecha is not null and (p_fecha < current_date or p_fecha > current_date + 365))
     or (p_fin is not null and (p_fecha is null or p_fin < p_fecha or p_fin > p_fecha + 89)) then
    raise exception 'Revisa los datos del grupo' using errcode = 'check_violation';
  end if;

  perform pg_advisory_xact_lock(hashtext('crear_grupo:' || yo::text));
  if (select count(*) from public.grupos g where g.creador_id = yo and public.grupo_abierto(g)) >= 3 then
    raise exception 'Ya organizas 3 grupos. Cierra alguno antes de crear otro.' using errcode = 'P0001';
  end if;
  select * into mio from public.perfiles where id = yo;
  if mio.grupos_creados_dia is not null and mio.grupos_creados_dia >= public.hoy() and mio.grupos_creados >= 5 then
    raise exception 'Has creado muchos grupos hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
  end if;
  update public.perfiles
  set grupos_creados = case when grupos_creados_dia is null or grupos_creados_dia < public.hoy() then 1 else grupos_creados + 1 end,
      grupos_creados_dia = greatest(coalesce(grupos_creados_dia, public.hoy()), public.hoy())
  where id = yo;

  -- Sin ruta o sin fecha de fin (versiones anteriores de la app), las del perfil.
  insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, etapa_inicio, fecha_inicio, dias, plazas, privado)
  values (yo, nombre, descripcion, p_modo, p_ritmo, coalesce(p_ruta, mio.ruta_id), p_etapa, p_fecha, coalesce(p_fin - p_fecha + 1, mio.dias), p_plazas, coalesce(p_privado, false))
  returning id into nuevo;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (nuevo, yo, 'miembro');
  return nuevo;
end;
$$;
revoke all on function public.crear_grupo(text, text, text, text, date, int, text, int, boolean, date) from public, anon;
grant execute on function public.crear_grupo(text, text, text, text, date, int, text, int, boolean, date) to authenticated;

drop function public.editar_grupo(bigint, text, text, int, boolean);
create function public.editar_grupo(p_grupo bigint, p_nombre text, p_descripcion text, p_plazas int, p_privado boolean default null,
  p_inicio date default null, p_fin date default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  v_nombre text := regexp_replace(public.limpiar_mensaje(p_nombre), '\s+', ' ', 'g');
  v_descripcion text := public.limpiar_mensaje(p_descripcion);
  actual public.grupos;
  v_inicio date;
  v_fin date;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  -- El mismo candado que crear_grupo, y siempre antes que el del grupo.
  if p_inicio is not null or p_fin is not null then
    perform pg_advisory_xact_lock(hashtext('crear_grupo:' || yo::text));
  end if;
  perform public.bloquear_grupo(p_grupo);
  if not public.puede_participar(yo)
     or not exists (select 1 from public.grupos g where g.id = p_grupo and g.creador_id = yo and public.grupo_vigente(g)) then
    raise exception 'Solo quien organiza puede cambiar el grupo' using errcode = 'insufficient_privilege';
  end if;
  if v_nombre is null or char_length(v_nombre) not between 1 and 40
     or v_descripcion is null or char_length(v_descripcion) > 240
     or p_plazas is null or p_plazas not between 2 and 10 then
    raise exception 'Revisa los datos del grupo' using errcode = 'check_violation';
  end if;
  if p_plazas < (select count(*) from public.grupo_miembros where grupo_id = p_grupo and estado = 'miembro') then
    raise exception 'No puede haber menos plazas que integrantes.' using errcode = 'P0001';
  end if;
  -- Fechas: null es «sin cambios». Solo se revisan si alguna cambia de verdad.
  select * into actual from public.grupos where id = p_grupo;
  v_inicio := coalesce(p_inicio, actual.fecha_inicio);
  v_fin := coalesce(p_fin, v_inicio + actual.dias - 1);
  if (v_inicio, v_fin) is distinct from (actual.fecha_inicio, public.fin_grupo(actual))
     and (v_inicio is null or v_fin < v_inicio or v_fin > v_inicio + 89 or v_fin < current_date
          or v_inicio > current_date + 365) then
    raise exception 'Revisa las fechas: el viaje puede durar 90 días como mucho y no puede haber terminado ya.' using errcode = 'P0001';
  end if;
  -- Alargar un viaje terminado lo reabre: cuenta para el límite de 3.
  if not public.grupo_abierto(actual) and v_fin >= current_date
     and (select count(*) from public.grupos o where o.creador_id = yo and o.id <> p_grupo and public.grupo_abierto(o)) >= 3 then
    raise exception 'Ya organizas 3 grupos. Cierra alguno antes de crear otro.' using errcode = 'P0001';
  end if;
  update public.grupos set fecha_inicio = v_inicio, dias = coalesce(v_fin - v_inicio + 1, dias), nombre = v_nombre, descripcion = v_descripcion, plazas = p_plazas,
    privado = coalesce(p_privado, privado) where id = p_grupo;
end;
$$;
revoke all on function public.editar_grupo(bigint, text, text, int, boolean, date, date) from public, anon;
grant execute on function public.editar_grupo(bigint, text, text, int, boolean, date, date) to authenticated;

drop function public.descubrir_grupos(int, boolean, text);
create function public.descubrir_grupos(
  p_limite       int     default 50,
  p_solo_mi_ruta boolean default false,
  p_modo         text    default null,
  p_desde        date    default null,
  p_hasta        date    default null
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
  puntuacion           int,
  etapa_inicio         int   -- desde dónde sale el grupo (null: no lo ha dicho)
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
      and public.grupo_abierto(g)
      and not g.privado
      and public.puede_participar(g.creador_id)
      and (not coalesce(p_solo_mi_ruta, false) or g.ruta_id = yo.ruta_id)
      and (p_modo is null or g.modo = p_modo)
      -- Por semanas: con fechas sueltas se podría averiguar el día exacto de salida.
      and (p_desde is null or date_trunc('week', g.fecha_inicio) >= date_trunc('week', p_desde))
      and (p_hasta is null or date_trunc('week', g.fecha_inicio) <= date_trunc('week', p_hasta))
      -- Ni los míos, ni los que ya pedí, ni donde me rechazaron, ni los descartados.
      and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = yo.id)
      and not exists (select 1 from public.grupos_descartados d where d.grupo_id = g.id and d.usuario_id = yo.id)
      and not public.bloqueo_en_grupo(g.id, yo.id)
  )
  select c.id, c.nombre, c.descripcion, c.modo, c.ritmo, c.ruta_id,
    date_trunc('week', c.fecha_inicio)::date, c.plazas::int, c.n, c.coincide,
    least(99, 10 + least(c.coincide, 4) * 12
      + case when c.mismo_ritmo then 20 else 0 end
      + case when c.mismo_modo then 21 else 0 end)::int as puntuacion,
    c.etapa_inicio::int
  from candidatos c
  where c.n < c.plazas
  -- Primero tu ruta y tus fechas; luego por afinidad; los más nuevos antes.
  order by c.misma_ruta desc, (c.coincide > 0) desc, puntuacion desc, c.creado_en desc, c.id desc
  limit least(greatest(coalesce(p_limite, 50), 1), 50);
$$;
revoke all on function public.descubrir_grupos(int, boolean, text, date, date) from public, anon;
grant execute on function public.descubrir_grupos(int, boolean, text, date, date) to authenticated;

drop function public.mis_grupos();
create function public.mis_grupos()
returns table (
  id           bigint,
  nombre       text,
  descripcion  text,
  modo         text,
  ritmo        text,
  ruta_id      text,
  fecha_inicio date,     -- exacta para miembros; la semana si está pendiente
  plazas       int,
  ocupadas     int,
  estado       text,
  soy_creador  boolean,
  vigente      boolean,
  solicitudes  int,
  sin_leer     int,
  miembros     jsonb,    -- [{id, usuario, organiza}] solo para miembros
  enlace_whatsapp text,   -- solo para miembros
  con_foto     boolean,  -- la foto se pide aparte (función «fotos»)
  foto_path    text,     -- solo para quien organiza (es su fichero)
  etapa_inicio int,
  privado      boolean,
  fecha_fin    date,     -- solo para miembros
  caduca       date,     -- último día para escribir (solo miembros)
  activo       boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.nombre, g.descripcion, g.modo, g.ritmo, g.ruta_id,
    case when yo.estado = 'miembro' then g.fecha_inicio else date_trunc('week', g.fecha_inicio)::date end,
    g.plazas::int,
    -- Se cuentan las mismas personas que se listan: el contador no delata a
    -- quien te ha bloqueado o está moderado.
    (select count(*) from public.grupo_miembros m join public.perfiles p on p.id = m.usuario_id
     where m.grupo_id = g.id and m.estado = 'miembro'
       and (p.id = yo.usuario_id or (p.visible and not p.oculto_por_moderacion
                                     and not public.hay_bloqueo(yo.usuario_id, p.id))))::int,
    yo.estado,
    g.creador_id = yo.usuario_id,
    -- Quien espera respuesta no recibe el día en que caduca.
    case when yo.estado = 'miembro' then public.grupo_vigente(g) else public.grupo_abierto(g) end,
    case when g.creador_id = yo.usuario_id and public.grupo_vigente(g) then
      (select count(*) from public.grupo_miembros m
       where m.grupo_id = g.id and m.estado = 'pendiente' and public.puede_ver(yo.usuario_id, m.usuario_id)
         and not public.bloqueo_en_grupo(g.id, m.usuario_id))::int
    else 0 end,
    case when yo.estado = 'miembro' then
      (select count(*) from public.grupo_mensajes x
       where x.grupo_id = g.id and x.id > yo.leido_hasta and x.de_id <> yo.usuario_id
         and not public.hay_bloqueo(yo.usuario_id, x.de_id)
         and not exists (select 1 from public.perfiles p where p.id = x.de_id and p.oculto_por_moderacion))::int
    else 0 end,
    case when yo.estado = 'miembro' and public.puede_participar(yo.usuario_id) then coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'usuario', p.usuario, 'organiza', p.id = g.creador_id)
                       order by (p.id = g.creador_id) desc, m.creado_en)
      from public.grupo_miembros m
      join public.perfiles p on p.id = m.usuario_id
      where m.grupo_id = g.id and m.estado = 'miembro'
        and (p.id = yo.usuario_id or (p.visible and not p.oculto_por_moderacion
                                      and not public.hay_bloqueo(yo.usuario_id, p.id)))
    ), '[]'::jsonb) else '[]'::jsonb end,
    case when yo.estado = 'miembro' and public.puede_participar(yo.usuario_id) and public.grupo_vigente(g)
      then g.enlace_whatsapp end,
    yo.estado = 'miembro' and g.foto_path is not null,
    case when g.creador_id = yo.usuario_id then g.foto_path end,
    g.etapa_inicio::int,
    g.privado,
    case when yo.estado = 'miembro' then public.fin_grupo(g) end,
    case when yo.estado = 'miembro' then public.caduca_grupo(g) end,
    -- Ni si hay mensajes: eso solo es de quien está dentro.
    case when yo.estado = 'miembro' then public.grupo_activo(g) else public.grupo_abierto(g) end
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (case when yo.estado = 'miembro' then public.grupo_activo(g) else public.grupo_abierto(g) end) desc, (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

create or replace function public.purgar_grupos_antiguos()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  -- Tres meses después de caducar (o grupo sin fecha de hace un año).
  delete from public.grupos g
  where (public.caduca_grupo(g) + interval '3 months')::date < current_date
     or (g.fecha_inicio is null and g.creado_en < now() - interval '365 days');
  get diagnostics n = row_count;
  -- Al caducar ya no se decide nada: las solicitudes sin responder se borran.
  delete from public.grupo_miembros m using public.grupos g
  where g.id = m.grupo_id and m.estado = 'pendiente' and not public.grupo_vigente(g);
  delete from public.grupo_mensajes where creado_en < now() - interval '180 days';
  return n;
end;
$$;
