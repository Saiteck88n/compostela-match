-- =============================================================================
-- Compostela Match · Fase 3C2 · Grupos reales con chat de grupo
--   * Un grupo pertenece a una ruta (la de quien lo crea) y tiene plazas.
--   * Se entra pidiendo plaza: quien organiza acepta o rechaza. Rechazado o
--     expulsado = no se puede volver a pedir (sin insistencia).
--   * Ningún acceso directo a las tablas: todo pasa por funciones, que no
--     revelan si un grupo existe a quien no puede verlo.
--   * Bloqueos: no ves grupos donde hay alguien bloqueado (en cualquier
--     sentido) ni puedes entrar en ellos; dentro de un grupo, no ves los
--     mensajes de quien has bloqueado o te ha bloqueado.
--   * Retención: el grupo y su chat se borran 30 días después de terminar el
--     viaje; cualquier mensaje, a los 180 días.
-- =============================================================================

create table public.grupos (
  id           bigint generated always as identity primary key,
  creador_id   uuid not null references public.perfiles (id) on delete cascade,
  nombre       text not null check (char_length(nombre) between 1 and 40),
  descripcion  text not null default '' check (char_length(descripcion) <= 240),
  modo         text not null check (modo in ('pie', 'bici')),
  ritmo        text not null check (ritmo in ('tranquilo', 'moderado', 'rapido')),
  ruta_id      text not null check (char_length(ruta_id) <= 40),
  fecha_inicio date,
  dias         smallint not null default 20 check (dias between 5 and 45),
  plazas       smallint not null check (plazas between 2 and 10),
  creado_en    timestamptz not null default now()
);
create index grupos_ruta on public.grupos (ruta_id, fecha_inicio);
create index grupos_creador on public.grupos (creador_id, creado_en);

create table public.grupo_miembros (
  grupo_id     bigint not null references public.grupos (id) on delete cascade,
  usuario_id   uuid not null references public.perfiles (id) on delete cascade,
  estado       text not null check (estado in ('pendiente', 'miembro', 'rechazado')),
  -- Último mensaje leído: solo sirve para el contador propio de "nuevos";
  -- nadie más lo ve.
  leido_hasta  bigint not null default 0,
  creado_en    timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);
create index grupo_miembros_usuario on public.grupo_miembros (usuario_id, estado);
create index grupo_miembros_estado on public.grupo_miembros (grupo_id, estado);

create table public.grupo_mensajes (
  id         bigint generated always as identity primary key,
  grupo_id   bigint not null references public.grupos (id) on delete cascade,
  de_id      uuid not null references auth.users (id) on delete cascade,
  texto      text not null check (char_length(texto) between 1 and 1000),
  creado_en  timestamptz not null default now()
);
create index grupo_mensajes_grupo on public.grupo_mensajes (grupo_id, id desc);
create index grupo_mensajes_ritmo on public.grupo_mensajes (de_id, creado_en);
create index grupo_mensajes_antiguedad on public.grupo_mensajes (creado_en);

-- Contador de grupos creados hoy (como cambios_viaje): borrar un grupo no lo
-- descuenta.
alter table public.perfiles
  add column grupos_creados smallint not null default 0,
  add column grupos_creados_dia date;

alter table public.grupos enable row level security;
alter table public.grupo_miembros enable row level security;
alter table public.grupo_mensajes enable row level security;
revoke all on public.grupos, public.grupo_miembros, public.grupo_mensajes from anon, authenticated;

-- Las pruebas de una denuncia pueden venir del chat 1 a 1 o de un grupo: los
-- identificadores de mensaje se distinguen por su origen.
alter table public.denuncia_mensajes add column origen text not null default 'chat'
  check (origen in ('chat', 'grupo'));
alter table public.denuncia_mensajes drop constraint denuncia_mensajes_pkey;
alter table public.denuncia_mensajes add primary key (denuncia_id, origen, mensaje_id);
alter table public.denuncias add column mensaje_origen text
  check (mensaje_origen is null or mensaje_origen in ('chat', 'grupo'));
update public.denuncias set mensaje_origen = 'chat' where mensaje_id is not null;

-- ---------------------------------------------------------------------------
-- Utilidades (no ejecutables desde la app)
-- ---------------------------------------------------------------------------

-- ¿Participa en la comunidad? Perfil visible, no moderado y con términos.
create or replace function public.puede_participar(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select u is not null
    and exists (select 1 from public.perfiles p where p.id = u and p.visible and not p.oculto_por_moderacion)
    and public.tiene_consentimiento(u, 'terminos');
$$;
revoke all on function public.puede_participar(uuid) from public, anon, authenticated;

-- El grupo sigue activo hasta 7 días después de terminar el viaje.
create or replace function public.grupo_vigente(g public.grupos)
returns boolean
language sql
stable
set search_path = ''
as $$
  select g.id is not null and (g.fecha_inicio is null or g.fecha_inicio + g.dias + 7 >= current_date);
$$;
revoke all on function public.grupo_vigente(public.grupos) from public, anon, authenticated;

create or replace function public.es_miembro(p_grupo bigint, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.grupo_miembros
    where grupo_id = p_grupo and usuario_id = u and estado = 'miembro'
  );
$$;
revoke all on function public.es_miembro(bigint, uuid) from public, anon, authenticated;

-- ¿Hay un bloqueo (en cualquier sentido) entre `u` y algún miembro del grupo?
create or replace function public.bloqueo_en_grupo(p_grupo bigint, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.grupo_miembros m
    where m.grupo_id = p_grupo and m.estado = 'miembro' and m.usuario_id <> u
      and public.hay_bloqueo(u, m.usuario_id)
  );
$$;
revoke all on function public.bloqueo_en_grupo(bigint, uuid) from public, anon, authenticated;

-- ¿Puede `u` usar el chat del grupo ahora mismo?
create or replace function public.puede_chatear_grupo(p_grupo bigint, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.puede_participar(u)
    and public.es_miembro(p_grupo, u)
    and exists (select 1 from public.grupos g where g.id = p_grupo and public.grupo_vigente(g));
$$;
revoke all on function public.puede_chatear_grupo(bigint, uuid) from public, anon, authenticated;

-- Candado por grupo: plazas, altas y traspasos no se pisan entre sí.
create or replace function public.bloquear_grupo(p_grupo bigint)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtext('grupo:' || p_grupo::text));
$$;
revoke all on function public.bloquear_grupo(bigint) from public, anon, authenticated;

-- Si se va quien organiza, organiza el miembro más antiguo; si no queda
-- nadie, el grupo se cierra.
create or replace function public.traspasar_grupo(p_grupo bigint, saliente uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  siguiente uuid;
begin
  perform public.bloquear_grupo(p_grupo);  -- reentrante: salir_grupo ya lo tiene
  -- Prefiere a quien puede gestionar el grupo (no oculto ni moderado).
  select m.usuario_id into siguiente
  from public.grupo_miembros m
  where m.grupo_id = p_grupo and m.estado = 'miembro' and m.usuario_id <> saliente
  order by public.puede_participar(m.usuario_id) desc, m.creado_en, m.usuario_id
  limit 1;
  if siguiente is null then
    delete from public.grupos where id = p_grupo;
  else
    update public.grupos set creador_id = siguiente where id = p_grupo;
  end if;
end;
$$;
revoke all on function public.traspasar_grupo(bigint, uuid) from public, anon, authenticated;

-- Al borrar la cuenta, sus grupos pasan a otro miembro en vez de borrarse.
create or replace function public.al_borrar_perfil_grupos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  g bigint;
begin
  for g in select id from public.grupos where creador_id = old.id loop
    perform public.traspasar_grupo(g, old.id);
  end loop;
  return old;
end;
$$;
revoke execute on function public.al_borrar_perfil_grupos() from public, anon, authenticated;

create trigger perfiles_traspasan_grupos
  before delete on public.perfiles
  for each row execute function public.al_borrar_perfil_grupos();


-- ---------------------------------------------------------------------------
-- Crear
-- ---------------------------------------------------------------------------
create or replace function public.crear_grupo(
  p_nombre text, p_descripcion text, p_modo text, p_ritmo text, p_fecha date, p_plazas int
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
     or (p_fecha is not null and (p_fecha < current_date or p_fecha > current_date + 365)) then
    raise exception 'Revisa los datos del grupo' using errcode = 'check_violation';
  end if;

  perform pg_advisory_xact_lock(hashtext('crear_grupo:' || yo::text));
  if (select count(*) from public.grupos g where g.creador_id = yo and public.grupo_vigente(g)) >= 3 then
    raise exception 'Ya organizas 3 grupos. Cierra alguno antes de crear otro.' using errcode = 'P0001';
  end if;
  select * into mio from public.perfiles where id = yo;
  if mio.grupos_creados_dia is not distinct from current_date and mio.grupos_creados >= 5 then
    raise exception 'Has creado muchos grupos hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
  end if;
  update public.perfiles
  set grupos_creados = case when grupos_creados_dia is distinct from current_date then 1 else grupos_creados + 1 end,
      grupos_creados_dia = current_date
  where id = yo;

  -- El grupo hereda la ruta y la duración del viaje de quien lo crea.
  insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, fecha_inicio, dias, plazas)
  values (yo, nombre, descripcion, p_modo, p_ritmo, mio.ruta_id, p_fecha, mio.dias, p_plazas)
  returning id into nuevo;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (nuevo, yo, 'miembro');
  return nuevo;
end;
$$;
revoke all on function public.crear_grupo(text, text, text, text, date, int) from public, anon;
grant execute on function public.crear_grupo(text, text, text, text, date, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Descubrir grupos de mi ruta
-- ---------------------------------------------------------------------------
create or replace function public.descubrir_grupos(p_limite int default 30)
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
  puntuacion           int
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
      (g.modo = yo.modo) as mismo_modo
    from public.grupos g, yo
    where g.ruta_id = yo.ruta_id
      and public.puede_participar(yo.id)
      and public.grupo_vigente(g)
      and public.puede_participar(g.creador_id)
      -- Ni los míos, ni los que ya pedí, ni donde me rechazaron.
      and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = yo.id)
      and not public.bloqueo_en_grupo(g.id, yo.id)
  )
  select c.id, c.nombre, c.descripcion, c.modo, c.ritmo, c.ruta_id,
    date_trunc('week', c.fecha_inicio)::date, c.plazas::int, c.n, c.coincide,
    least(99, 10 + least(c.coincide, 4) * 12
      + case when c.mismo_ritmo then 20 else 0 end
      + case when c.mismo_modo then 21 else 0 end)::int as puntuacion
  from candidatos c
  where c.n < c.plazas
  order by puntuacion desc, c.creado_en desc
  limit least(greatest(coalesce(p_limite, 30), 1), 50);
$$;
revoke all on function public.descubrir_grupos(int) from public, anon;
grant execute on function public.descubrir_grupos(int) to authenticated;

-- ---------------------------------------------------------------------------
-- Pedir plaza, responder, salir, expulsar
-- ---------------------------------------------------------------------------
create or replace function public.solicitar_unirse(p_grupo bigint)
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
  perform pg_advisory_xact_lock(hashtext('solicitudes:' || yo::text));
  perform public.bloquear_grupo(p_grupo);
  select * into g from public.grupos where id = p_grupo;
  select estado into actual from public.grupo_miembros where grupo_id = p_grupo and usuario_id = yo;
  if actual in ('pendiente', 'miembro') then
    return;  -- ya está hecho
  end if;
  -- Mismo error para "no existe", "otra ruta", "bloqueo" o "rechazado": no
  -- se puede deducir nada de quién está dentro.
  if g.id is null or actual = 'rechazado' or not public.grupo_vigente(g)
     or g.ruta_id <> (select p.ruta_id from public.perfiles p where p.id = yo)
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
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (p_grupo, yo, 'pendiente');
end;
$$;
revoke all on function public.solicitar_unirse(bigint) from public, anon;
grant execute on function public.solicitar_unirse(bigint) to authenticated;

-- Solicitudes pendientes de un grupo que organizo (datos de tarjeta, nunca
-- edad exacta ni fecha exacta).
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
  creado_en            timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, public.tramo_edad(p.edad), p.descripcion, p.idiomas, p.modo, p.ritmo,
         public.semanas_coincidencia(g.fecha_inicio, g.dias, p.fecha_inicio, p.dias), m.creado_en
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

create or replace function public.responder_solicitud(p_grupo bigint, p_usuario uuid, p_aceptar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
begin
  perform public.bloquear_grupo(p_grupo);
  select * into g from public.grupos where id = p_grupo;
  if g.id is null or g.creador_id is distinct from yo or not public.puede_participar(yo)
     or not exists (select 1 from public.grupo_miembros
                    where grupo_id = p_grupo and usuario_id = p_usuario and estado = 'pendiente') then
    raise exception 'Esa solicitud ya no está disponible' using errcode = 'insufficient_privilege';
  end if;

  if not coalesce(p_aceptar, false) then
    update public.grupo_miembros set estado = 'rechazado'
    where grupo_id = p_grupo and usuario_id = p_usuario;
    return;
  end if;

  if not public.grupo_vigente(g) or not public.puede_ver(yo, p_usuario)
     or public.bloqueo_en_grupo(p_grupo, p_usuario) then
    raise exception 'Esa solicitud ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.grupo_miembros where grupo_id = p_grupo and estado = 'miembro') >= g.plazas then
    raise exception 'El grupo ya está completo.' using errcode = 'P0001';
  end if;
  update public.grupo_miembros set estado = 'miembro', creado_en = now()
  where grupo_id = p_grupo and usuario_id = p_usuario;
end;
$$;
revoke all on function public.responder_solicitud(bigint, uuid, boolean) from public, anon;
grant execute on function public.responder_solicitud(bigint, uuid, boolean) to authenticated;

-- Salir de un grupo o retirar la solicitud. Si me rechazaron, eso se queda.
create or replace function public.salir_grupo(p_grupo bigint)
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
  perform public.bloquear_grupo(p_grupo);
  if exists (select 1 from public.grupos where id = p_grupo and creador_id = yo) then
    perform public.traspasar_grupo(p_grupo, yo);
  end if;
  delete from public.grupo_miembros
  where grupo_id = p_grupo and usuario_id = yo and estado in ('pendiente', 'miembro');
end;
$$;
revoke all on function public.salir_grupo(bigint) from public, anon;
grant execute on function public.salir_grupo(bigint) to authenticated;

-- Quien organiza puede sacar a alguien; no podrá volver a pedir plaza.
create or replace function public.quitar_miembro(p_grupo bigint, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  perform public.bloquear_grupo(p_grupo);
  if p_usuario = yo or not public.puede_participar(yo)
     or not exists (select 1 from public.grupos where id = p_grupo and creador_id = yo)
     or not public.es_miembro(p_grupo, p_usuario) then
    raise exception 'No puedes hacer eso' using errcode = 'insufficient_privilege';
  end if;
  update public.grupo_miembros set estado = 'rechazado'
  where grupo_id = p_grupo and usuario_id = p_usuario;
end;
$$;
revoke all on function public.quitar_miembro(bigint, uuid) from public, anon;
grant execute on function public.quitar_miembro(bigint, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Mis grupos
-- ---------------------------------------------------------------------------
create or replace function public.mis_grupos()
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
  miembros     jsonb     -- [{id, usuario, organiza}] solo para miembros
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
    ), '[]'::jsonb) else '[]'::jsonb end
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

-- ---------------------------------------------------------------------------
-- Chat de grupo
-- ---------------------------------------------------------------------------
create or replace function public.enviar_mensaje_grupo(p_grupo bigint, p_texto text)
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
  perform pg_advisory_xact_lock(hashtext('mensajes_grupo:' || yo::text));
  if not public.puede_chatear_grupo(p_grupo, yo) then
    raise exception 'Ya no estás en este grupo' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.grupo_mensajes where de_id = yo and creado_en > now() - interval '1 minute') >= 20
     or (select count(*) from public.grupo_mensajes where de_id = yo and creado_en > now() - interval '24 hours') >= 300 then
    raise exception 'Vas muy rápido. Espera un poco antes de seguir escribiendo.' using errcode = 'P0001';
  end if;
  insert into public.grupo_mensajes (grupo_id, de_id, texto) values (p_grupo, yo, limpio) returning id into nuevo;
  return nuevo;
end;
$$;
revoke all on function public.enviar_mensaje_grupo(bigint, text) from public, anon;
grant execute on function public.enviar_mensaje_grupo(bigint, text) to authenticated;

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
  if not public.puede_chatear_grupo(p_grupo, yo) then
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
revoke all on function public.conversacion_grupo(bigint, bigint, int) from public, anon;
grant execute on function public.conversacion_grupo(bigint, bigint, int) to authenticated;

-- Solo para el contador propio de "nuevos".
create or replace function public.marcar_leidos_grupo(p_grupo bigint, p_hasta bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.grupo_miembros
  set leido_hasta = greatest(leido_hasta, least(p_hasta, (select coalesce(max(id), 0) from public.grupo_mensajes where grupo_id = p_grupo)))
  where grupo_id = p_grupo and usuario_id = (select auth.uid()) and estado = 'miembro';
$$;
revoke all on function public.marcar_leidos_grupo(bigint, bigint) from public, anon;
grant execute on function public.marcar_leidos_grupo(bigint, bigint) to authenticated;

-- Denunciar un mensaje de grupo (o añadirlo como prueba a la denuncia abierta).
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
  if m.id is null or m.de_id = yo or not public.puede_chatear_grupo(m.grupo_id, yo)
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
revoke all on function public.denunciar_mensaje_grupo(bigint, text, text) from public, anon;
grant execute on function public.denunciar_mensaje_grupo(bigint, text, text) to authenticated;

-- La función del chat 1 a 1 marca ahora el origen de sus pruebas.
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
  if m.id is null or m.a_id <> yo then
    raise exception 'No puedes denunciar ese mensaje' using errcode = 'insufficient_privilege';
  end if;

  select d.id into abierta from public.denuncias d
  where d.denunciante_id = yo and d.denunciado_id = m.de_id and d.estado = 'pendiente';

  if abierta is null then
    insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle, mensaje_id, mensaje_origen, texto_denunciado)
    values (yo, m.de_id, p_motivo, left(coalesce(p_detalle, ''), 500), m.id, 'chat', m.texto);
  else
    if (select count(*) from public.denuncia_mensajes where denuncia_id = abierta) >= 20 then
      raise exception 'Ya has aportado muchas pruebas a esta denuncia.' using errcode = 'P0001';
    end if;
    insert into public.denuncia_mensajes (denuncia_id, origen, mensaje_id, texto)
    values (abierta, 'chat', m.id, m.texto)
    on conflict do nothing;
  end if;
end;
$$;
revoke all on function public.denunciar_mensaje(bigint, text, text) from public, anon;
grant execute on function public.denunciar_mensaje(bigint, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Retención
-- ---------------------------------------------------------------------------
create or replace function public.purgar_grupos_antiguos()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  -- Viaje terminado hace más de 30 días (o grupo sin fecha de hace un año).
  delete from public.grupos g
  where (g.fecha_inicio is not null and g.fecha_inicio + g.dias + 30 < current_date)
     or (g.fecha_inicio is null and g.creado_en < now() - interval '365 days');
  get diagnostics n = row_count;
  delete from public.grupo_mensajes where creado_en < now() - interval '180 days';
  return n;
end;
$$;
revoke all on function public.purgar_grupos_antiguos() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-grupos', '27 3 * * *', 'select public.purgar_grupos_antiguos()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: programa purgar_grupos_antiguos() de otra forma (%).', sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- Exportación RGPD: añade grupos y mensajes de grupo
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
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
