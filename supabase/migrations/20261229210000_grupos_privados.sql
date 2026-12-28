-- =============================================================================
-- Grupos públicos o privados
--   * Público (como hasta ahora): sale en Descubre y se puede pedir plaza.
--   * Privado: no sale en Descubre ni admite solicitudes. Solo se entra con una
--     invitación de quien organiza o con su enlace.
--   * Lo elige quien organiza al crearlo y lo puede cambiar. Las solicitudes ya
--     hechas siguen pendientes de respuesta.
-- Los parámetros nuevos tienen valor por defecto: las apps ya instaladas siguen
-- creando grupos públicos y, al editar uno, no cambian su privacidad.
-- =============================================================================
alter table public.grupos add column privado boolean not null default false;

drop function public.crear_grupo(text, text, text, text, date, int, text, int);
create function public.crear_grupo(
  p_nombre text, p_descripcion text, p_modo text, p_ritmo text, p_fecha date, p_plazas int,
  p_ruta text default null, p_etapa int default null, p_privado boolean default false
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
     or (p_fecha is not null and (p_fecha < current_date or p_fecha > current_date + 365)) then
    raise exception 'Revisa los datos del grupo' using errcode = 'check_violation';
  end if;

  perform pg_advisory_xact_lock(hashtext('crear_grupo:' || yo::text));
  if (select count(*) from public.grupos g where g.creador_id = yo and public.grupo_vigente(g)) >= 3 then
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

  -- Sin ruta elegida (versiones anteriores de la app), la del perfil. La
  -- duración del viaje es siempre la de quien lo crea.
  insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, etapa_inicio, fecha_inicio, dias, plazas, privado)
  values (yo, nombre, descripcion, p_modo, p_ritmo, coalesce(p_ruta, mio.ruta_id), p_etapa, p_fecha, mio.dias, p_plazas, coalesce(p_privado, false))
  returning id into nuevo;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (nuevo, yo, 'miembro');
  return nuevo;
end;
$$;
revoke all on function public.crear_grupo(text, text, text, text, date, int, text, int, boolean) from public, anon;
grant execute on function public.crear_grupo(text, text, text, text, date, int, text, int, boolean) to authenticated;

drop function public.editar_grupo(bigint, text, text, int);
create function public.editar_grupo(p_grupo bigint, p_nombre text, p_descripcion text, p_plazas int, p_privado boolean default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  v_nombre text := regexp_replace(public.limpiar_mensaje(p_nombre), '\s+', ' ', 'g');
  v_descripcion text := public.limpiar_mensaje(p_descripcion);
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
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
  update public.grupos set nombre = v_nombre, descripcion = v_descripcion, plazas = p_plazas,
    privado = coalesce(p_privado, privado) where id = p_grupo;
end;
$$;
revoke all on function public.editar_grupo(bigint, text, text, int, boolean) from public, anon;
grant execute on function public.editar_grupo(bigint, text, text, int, boolean) to authenticated;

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
      and public.grupo_vigente(g)
      and not g.privado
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
      + case when c.mismo_modo then 21 else 0 end)::int as puntuacion,
    c.etapa_inicio::int
  from candidatos c
  where c.n < c.plazas
  -- Primero tu ruta y tus fechas; luego por afinidad; los más nuevos antes.
  order by c.misma_ruta desc, (c.coincide > 0) desc, puntuacion desc, c.creado_en desc, c.id desc
  limit least(greatest(coalesce(p_limite, 50), 1), 50);
$$;
revoke all on function public.descubrir_grupos(int, boolean, text) from public, anon;
grant execute on function public.descubrir_grupos(int, boolean, text) to authenticated;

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
  if g.id is null or g.privado or actual = 'rechazado' or not public.grupo_vigente(g)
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
revoke all on function public.solicitar_unirse(bigint, text, boolean) from public, anon;
grant execute on function public.solicitar_unirse(bigint, text, boolean) to authenticated;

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
  privado      boolean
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
    public.grupo_vigente(g),
    case when g.creador_id = yo.usuario_id then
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
    g.privado
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

-- Descartar un grupo privado por su número no puede servir para saber que
-- existe ni cómo se llama (los descartados salen en la descarga de tus datos).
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
    and public.grupo_vigente(g)
    and not g.privado
    and public.puede_participar(g.creador_id)
    and not public.bloqueo_en_grupo(g.id, yo)
  on conflict do nothing;
exception
  -- El grupo se ha borrado justo ahora: no hay nada que descartar.
  when foreign_key_violation then null;
end;
$$;
revoke all on function public.descartar_grupo(bigint) from public, anon;
grant execute on function public.descartar_grupo(bigint) to authenticated;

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
