-- Grupos con ruta y salida propias, más datos de quien pide plaza y sellos en bici.

-- ---------------------------------------------------------------------------
-- 1. Desde dónde sale el grupo (número de etapa de su ruta)
-- ---------------------------------------------------------------------------
alter table public.grupos
  add column etapa_inicio smallint check (etapa_inicio between 1 and 200);

-- Los parámetros nuevos llevan valor por defecto: las versiones anteriores de
-- la app siguen creando grupos (con la ruta del perfil y sin salida).
drop function public.crear_grupo(text, text, text, text, date, int);
create function public.crear_grupo(
  p_nombre text, p_descripcion text, p_modo text, p_ritmo text, p_fecha date, p_plazas int,
  p_ruta text default null, p_etapa int default null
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
  insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, etapa_inicio, fecha_inicio, dias, plazas)
  values (yo, nombre, descripcion, p_modo, p_ritmo, coalesce(p_ruta, mio.ruta_id), p_etapa, p_fecha, mio.dias, p_plazas)
  returning id into nuevo;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (nuevo, yo, 'miembro');
  return nuevo;
end;
$$;
revoke all on function public.crear_grupo(text, text, text, text, date, int, text, int) from public, anon;
grant execute on function public.crear_grupo(text, text, text, text, date, int, text, int) to authenticated;

drop function public.descubrir_grupos(int, boolean, text);
create function public.descubrir_grupos(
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
  etapa_inicio int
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
    g.etapa_inicio::int
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

drop function public.mis_invitaciones_grupo();
create function public.mis_invitaciones_grupo()
returns table (id bigint, nombre text, descripcion text, ruta_id text, modo text, ritmo text,
               semana_inicio date, plazas int, ocupadas int, organiza text, etapa_inicio int)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.nombre, g.descripcion, g.ruta_id, g.modo, g.ritmo, date_trunc('week', g.fecha_inicio)::date,
         g.plazas::int,
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro'),
         p.usuario, g.etapa_inicio::int
  from public.grupo_invitados i
  join public.grupos g on g.id = i.grupo_id
  join public.perfiles p on p.id = i.invitado_por
  where i.usuario_id = (select auth.uid()) and public.invitacion_en_pie(i)
  order by i.creado_en desc
  limit 50;
$$;
revoke all on function public.mis_invitaciones_grupo() from public, anon;
grant execute on function public.mis_invitaciones_grupo() to authenticated;

drop function public.grupo_por_invitacion(text);
create function public.grupo_por_invitacion(p_codigo text)
returns table (id bigint, nombre text, descripcion text, ruta_id text, fecha_inicio date, dias smallint,
               plazas smallint, ocupadas int, organiza text, ya_dentro boolean, etapa_inicio int)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.nombre, g.descripcion, g.ruta_id, g.fecha_inicio, g.dias, g.plazas,
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro'),
         (select p.usuario from public.perfiles p where p.id = g.creador_id),
         public.es_miembro(g.id, (select auth.uid())),
         g.etapa_inicio::int
  from public.grupo_invitaciones i
  join public.grupos g on g.id = i.grupo_id
  where i.huella = public.huella_invitacion(p_codigo)
    and i.caduca_en > now()
    and i.creado_por = g.creador_id
    and public.puede_participar((select auth.uid()))
    and public.grupo_vigente(g)
    and public.puede_participar(g.creador_id)
    and not public.hay_bloqueo((select auth.uid()), g.creador_id)
    and not public.bloqueo_en_grupo(g.id, (select auth.uid()))
    and not exists (select 1 from public.grupo_miembros m
                    where m.grupo_id = g.id and m.usuario_id = (select auth.uid()) and m.estado = 'rechazado');
$$;
revoke all on function public.grupo_por_invitacion(text) from public, anon;
grant execute on function public.grupo_por_invitacion(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Solicitudes: algo más de quien pide plaza, para poder decidir
-- ---------------------------------------------------------------------------
-- La app avisa de qué se enseña antes de enviar la petición y lo marca con
-- `ficha`. Las peticiones anteriores, o de una app sin ese aviso, no enseñan
-- los datos nuevos. Nunca salen la edad ni la fecha exactas, el lugar de
-- origen, el género ni el motivo.
alter table public.grupo_miembros add column ficha boolean not null default false;

drop function public.solicitar_unirse(bigint, text);
create function public.solicitar_unirse(p_grupo bigint, p_presentacion text default '', p_ficha boolean default false)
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
  -- Mismo error para "no existe", "bloqueo" o "rechazado": no se puede
  -- deducir nada de quién está dentro. La ruta no limita (quien organiza decide).
  if g.id is null or actual = 'rechazado' or not public.grupo_vigente(g)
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

drop function public.solicitudes_grupo(bigint);
create function public.solicitudes_grupo(p_grupo bigint)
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
    and public.puede_participar(g.creador_id)
    and public.puede_ver(g.creador_id, p.id)
    -- Con un bloqueo con alguien de dentro, la solicitud no se ve (como si
    -- se hubiera retirado): no revela bloqueos entre terceros.
    and not public.bloqueo_en_grupo(g.id, p.id)
  order by m.creado_en;
$$;
revoke all on function public.solicitudes_grupo(bigint) from public, anon;
grant execute on function public.solicitudes_grupo(bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Credencial en bici: un día junta varias etapas
-- ---------------------------------------------------------------------------
-- Al marcar dónde llegas se sellan también las que has pasado desde el último
-- sello (o desde tu salida). Con un salto de más de 6 etapas no se da por
-- hecho que las hayas pedaleado: solo se sella la marcada. Si borraste el
-- último sello, puede volver al marcar la siguiente (solo lo ves tú).
create or replace function public.sellar_etapa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  desde int := new.etapa_hoy;
begin
  if new.etapa_hoy is not null and new.etapa_hoy is distinct from old.etapa_hoy then
    if new.modo = 'bici' then
      select greatest(coalesce(max(s.etapa) + 1, new.etapa), new.etapa) into desde
      from public.sellos s
      where s.usuario_id = new.id and s.ruta_id = new.ruta_id and s.etapa < new.etapa_hoy;
      if desde > new.etapa_hoy or new.etapa_hoy - desde >= 6 then
        desde := new.etapa_hoy;
      end if;
    end if;
    insert into public.sellos (usuario_id, ruta_id, etapa, dia)
    select new.id, new.ruta_id, n, public.hoy() from generate_series(desde, new.etapa_hoy) n
    on conflict (usuario_id, ruta_id, etapa) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.sellar_etapa() from public, anon, authenticated;
