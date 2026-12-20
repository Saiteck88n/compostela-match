-- Grupos de salida (y «Envíanos tu opinión», al final).
-- Grupos de salida: uno por ruta, semana de salida y modo (a pie / en bici).
-- Resuelven el arranque con poca gente: quien sale la misma semana por la
-- misma ruta acaba en la misma sala, en vez de ser perfiles sueltos.
-- · Abiertos: se entra sin aprobación (como mucho 40 personas por grupo; si
--   se llena, se abre otro igual).
-- · Nadie organiza: no se puede echar a nadie; para eso, bloquear y denunciar.
--   El grupo lo «crea» la primera persona que se une; si borra su cuenta, el
--   grupo pasa a la siguiente y no se pierde.

alter table public.grupos add column salida boolean not null default false;
alter table public.grupos drop constraint grupos_plazas_check;
alter table public.grupos add constraint grupos_plazas_check
  check (plazas between 2 and 10 or (salida and plazas between 2 and 40));
create index grupos_salida on public.grupos (ruta_id, fecha_inicio, modo) where salida;

-- Nombre en español para las versiones de la app que no conocen los grupos de
-- salida (las nuevas lo traducen): «Francés · salida 7 jun».
create or replace function public.nombre_salida(p_ruta text, p_semana date)
returns text
language sql
immutable
set search_path = ''
as $$
  select left(
    case p_ruta
      when 'frances' then 'Francés' when 'portugues' then 'Portugués' when 'norte' then 'Norte'
      when 'primitivo' then 'Primitivo' when 'ingles' then 'Inglés' when 'plata' then 'Vía de la Plata'
      when 'invierno' then 'Invierno' when 'finisterre' then 'Finisterre' else p_ruta end
    || ' · salida ' || extract(day from p_semana)::int || ' '
    || (array['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'])[extract(month from p_semana)::int],
    40);
$$;
revoke all on function public.nombre_salida(text, date) from public, anon, authenticated;

-- Entrar en el grupo de salida de tu semana (lo crea si aún no existe).
-- Devuelve el id del grupo.
create or replace function public.unirme_a_salida()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  p public.perfiles;
  semana date;
  gid bigint;
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil y hazlo visible para unirte a grupos' using errcode = 'insufficient_privilege';
  end if;
  select * into p from public.perfiles where id = yo;
  if p.fecha_inicio is null then
    raise exception 'Pon tu fecha de salida en tu perfil para entrar en el grupo de tu semana.' using errcode = 'P0001';
  end if;
  if p.fecha_inicio < current_date - 30 then
    raise exception 'Tu fecha de salida ya ha pasado. Cámbiala en tu perfil.' using errcode = 'P0001';
  end if;
  semana := date_trunc('week', p.fecha_inicio)::date;
  -- Una sola persona a la vez por semana: no se crean dos grupos iguales.
  perform pg_advisory_xact_lock(hashtext('salida:' || p.ruta_id || ':' || semana::text || ':' || p.modo));

  -- ¿Ya estoy en el de mi semana?
  select g.id into gid
  from public.grupos g
  join public.grupo_miembros m on m.grupo_id = g.id and m.usuario_id = yo and m.estado = 'miembro'
  where g.salida and g.ruta_id = p.ruta_id and g.fecha_inicio = semana and g.modo = p.modo
  limit 1;
  if gid is not null then
    return gid;
  end if;

  -- Uno con sitio y sin bloqueos con nadie de dentro.
  select g.id into gid
  from public.grupos g
  where g.salida and g.ruta_id = p.ruta_id and g.fecha_inicio = semana and g.modo = p.modo
    and (select count(*) from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro') < g.plazas
    and not public.bloqueo_en_grupo(g.id, yo)
    and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = yo)
  order by g.id
  limit 1;

  if gid is null then
    insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, fecha_inicio, dias, plazas, salida)
    values (yo, public.nombre_salida(p.ruta_id, semana), '', p.modo, 'moderado', p.ruta_id, semana, 35, 40, true)
    returning id into gid;
  end if;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (gid, yo, 'miembro');
  return gid;
end;
$$;
revoke all on function public.unirme_a_salida() from public, anon;
grant execute on function public.unirme_a_salida() to authenticated;

-- El grupo de salida de mi semana, para ofrecerlo: cuántas personas hay (en
-- tramos, como el resto de recuentos) y si ya estoy dentro. Sin fecha de
-- salida no devuelve nada.
create or replace function public.mi_salida()
returns table (
  grupo_id    bigint,
  semana      date,
  personas    int,
  soy_miembro boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles
    where id = (select auth.uid()) and fecha_inicio is not null and fecha_inicio >= current_date - 30
  ), mios as (
    select g.id from public.grupos g, yo
    join public.grupo_miembros m on m.usuario_id = yo.id and m.estado = 'miembro'
    where m.grupo_id = g.id and g.salida and g.ruta_id = yo.ruta_id
      and g.fecha_inicio = date_trunc('week', yo.fecha_inicio)::date and g.modo = yo.modo
  ), disponible as (
    select g.id from public.grupos g, yo
    where g.salida and g.ruta_id = yo.ruta_id
      and g.fecha_inicio = date_trunc('week', yo.fecha_inicio)::date and g.modo = yo.modo
      and not public.bloqueo_en_grupo(g.id, yo.id)
    order by g.id
    limit 1
  ), elegido as (
    select coalesce((select id from mios limit 1), (select id from disponible)) as id
  )
  select e.id, date_trunc('week', yo.fecha_inicio)::date,
    public.tramo_recuento(coalesce((select count(*) from public.grupo_miembros m
                                    where m.grupo_id = e.id and m.estado = 'miembro'), 0)),
    exists (select 1 from mios)
  from yo, elegido e;
$$;
revoke all on function public.mi_salida() from public, anon;
grant execute on function public.mi_salida() to authenticated;

-- Si quien «creó» un grupo de salida borra su cuenta, el grupo pasa a la
-- persona que lleva más tiempo dentro (si no, se borraría para todos).
create or replace function public.salida_cambia_de_creador()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.grupos g
  set creador_id = (
    select m.usuario_id from public.grupo_miembros m
    where m.grupo_id = g.id and m.estado = 'miembro' and m.usuario_id <> old.id
    order by m.creado_en
    limit 1)
  where g.creador_id = old.id and g.salida
    and exists (select 1 from public.grupo_miembros m
                where m.grupo_id = g.id and m.estado = 'miembro' and m.usuario_id <> old.id);
  return old;
end;
$$;
revoke all on function public.salida_cambia_de_creador() from public, anon, authenticated;

create trigger perfiles_salida_cambia_creador
  before delete on public.perfiles
  for each row execute function public.salida_cambia_de_creador();

-- En los grupos de salida no se echa a nadie.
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
     -- En un grupo de salida nadie organiza: no se puede echar a nadie
     -- (para eso están bloquear y denunciar).
     or not exists (select 1 from public.grupos where id = p_grupo and creador_id = yo and not salida)
     or not public.es_miembro(p_grupo, p_usuario) then
    raise exception 'No puedes hacer eso' using errcode = 'insufficient_privilege';
  end if;
  update public.grupo_miembros set estado = 'rechazado'
  where grupo_id = p_grupo and usuario_id = p_usuario;
end;
$$;
revoke all on function public.quitar_miembro(bigint, uuid) from public, anon;
grant execute on function public.quitar_miembro(bigint, uuid) to authenticated;

-- Pedir plaza: en un grupo de salida se entra directamente.
create or replace function public.solicitar_unirse(p_grupo bigint, p_presentacion text default '')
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
  if not g.salida and (select count(*) from public.grupo_miembros where usuario_id = yo and estado = 'pendiente') >= 10 then
    raise exception 'Tienes muchas solicitudes pendientes. Espera a que te respondan.' using errcode = 'P0001';
  end if;
  delete from public.solicitudes_grupo_hechas where usuario_id = yo and creado_en < now() - interval '2 days';
  if (select count(*) from public.solicitudes_grupo_hechas
      where usuario_id = yo and creado_en > now() - interval '1 day') >= 10 then
    raise exception 'Has pedido plaza en muchos grupos hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
  end if;
  insert into public.solicitudes_grupo_hechas (usuario_id) values (yo);
  -- Los grupos de salida son abiertos: se entra directamente.
  insert into public.grupo_miembros (grupo_id, usuario_id, estado, presentacion)
  values (p_grupo, yo, case when g.salida then 'miembro' else 'pendiente' end,
          case when g.salida then '' else btrim(coalesce(p_presentacion, '')) end);
end;
$$;
revoke all on function public.solicitar_unirse(bigint, text) from public, anon;
grant execute on function public.solicitar_unirse(bigint, text) to authenticated;

-- Descubrir y mis grupos: dicen si un grupo es de salida (la app lo traduce).
drop function if exists public.descubrir_grupos(int, boolean, text);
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
  salida               boolean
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
    c.salida
  from candidatos c
  where c.n < c.plazas
  -- Primero tu ruta y tus fechas; luego por afinidad; los más nuevos antes.
  order by c.misma_ruta desc, (c.coincide > 0) desc, puntuacion desc, c.creado_en desc, c.id desc
  limit least(greatest(coalesce(p_limite, 50), 1), 50);
$$;
revoke all on function public.descubrir_grupos(int, boolean, text) from public, anon;
grant execute on function public.descubrir_grupos(int, boolean, text) to authenticated;

drop function if exists public.mis_grupos();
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
  miembros     jsonb,    -- [{id, usuario, organiza}] solo para miembros
  enlace_whatsapp text,   -- solo para miembros
  salida       boolean   -- grupo de salida (abierto, uno por ruta, semana y modo)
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
    g.salida
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

-- ---------------------------------------------------------------------------
-- «Envíanos tu opinión»: llega al equipo (se lee por SQL); nadie más la ve.
-- ---------------------------------------------------------------------------
create table public.opiniones (
  id         bigint generated always as identity primary key,
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  texto      text not null check (char_length(texto) between 1 and 1000),
  creado_en  timestamptz not null default now()
);
create index opiniones_usuario on public.opiniones (usuario_id, creado_en);
alter table public.opiniones enable row level security;
revoke all on public.opiniones from public, anon, authenticated;

-- Como mucho 5 al día por persona.
create or replace function public.enviar_opinion(p_texto text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  limpio text := btrim(coalesce(p_texto, ''));
begin
  if yo is null or not exists (select 1 from public.perfiles where id = yo) then
    raise exception 'Completa tu perfil primero' using errcode = 'insufficient_privilege';
  end if;
  if char_length(limpio) not between 1 and 1000 then
    raise exception 'Escribe tu opinión (hasta 1.000 caracteres).' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('opiniones:' || yo::text));
  if (select count(*) from public.opiniones where usuario_id = yo and creado_en > now() - interval '1 day') >= 5 then
    raise exception 'Has enviado muchas opiniones hoy. Vuelve mañana.' using errcode = 'P0001';
  end if;
  insert into public.opiniones (usuario_id, texto) values (yo, limpio);
end;
$$;
revoke all on function public.enviar_opinion(text) from public, anon;
grant execute on function public.enviar_opinion(text) to authenticated;

-- Exportación de tus datos: ahora también con tus opiniones.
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
