-- =============================================================================
-- Gestionar el grupo desde «Integrantes»
--   * Quien organiza cambia el nombre, la descripción, las plazas y la foto.
--   * Añadir personas: invita a sus conexiones. Nadie entra sin decir que sí;
--     si dice que no, quien invitó no se entera y no puede insistir.
--   * La foto es un fichero de la carpeta de quien organiza. Solo la ven los
--     miembros (y moderación, si hay una denuncia), con enlaces cortos que
--     firma la función «fotos». Si cambia quien organiza, deja de verse.
--   * Los miembros pueden denunciar la ficha del grupo (nombre, texto, foto).
-- =============================================================================

alter table public.grupos add column foto_path text
  check (foto_path is null or foto_path ~ '^[0-9a-f-]{36}/grupo-[A-Za-z0-9_-]{1,58}\.jpg$');

create or replace function public.editar_grupo(p_grupo bigint, p_nombre text, p_descripcion text, p_plazas int)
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
  update public.grupos set nombre = v_nombre, descripcion = v_descripcion, plazas = p_plazas where id = p_grupo;
end;
$$;
revoke all on function public.editar_grupo(bigint, text, text, int) from public, anon;
grant execute on function public.editar_grupo(bigint, text, text, int) to authenticated;

-- Pone (o quita, con null) la foto. El fichero tiene que ser de quien organiza y existir.
create or replace function public.poner_foto_grupo(p_grupo bigint, p_foto text)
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
  -- Quitar la propia foto se puede siempre, también con el perfil oculto o el viaje terminado.
  if not exists (select 1 from public.grupos g where g.id = p_grupo and g.creador_id = yo
                 and (p_foto is null or (public.puede_participar(yo) and public.grupo_vigente(g)))) then
    raise exception 'Solo quien organiza puede cambiar el grupo' using errcode = 'insufficient_privilege';
  end if;
  if p_foto is not null and (
       split_part(p_foto, '/', 1) <> yo::text
       or not exists (select 1 from storage.objects o where o.bucket_id = 'fotos' and o.name = p_foto)) then
    raise exception 'Esa foto no vale' using errcode = 'check_violation';
  end if;
  update public.grupos set foto_path = p_foto where id = p_grupo;
end;
$$;
revoke all on function public.poner_foto_grupo(bigint, text) from public, anon;
grant execute on function public.poner_foto_grupo(bigint, text) to authenticated;

-- Con las fotos de grupo, 5 ficheros por persona se quedan cortos.
drop policy if exists "fotos: el dueño sube a su carpeta" on storage.objects;
create policy "fotos: el dueño sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.mis_ficheros('fotos') < 12
  );

-- La foto es de quien organizaba: al traspasar el grupo se quita.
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
    update public.grupos set creador_id = siguiente, enlace_whatsapp = null, foto_path = null where id = p_grupo;
  end if;
end;
$$;
revoke all on function public.traspasar_grupo(bigint, uuid) from public, anon, authenticated;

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
  foto_path    text      -- solo para quien organiza (es su fichero)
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
    case when g.creador_id = yo.usuario_id then g.foto_path end
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

-- ---------------------------------------------------------------------------
-- Invitar a una conexión
-- ---------------------------------------------------------------------------
create table public.grupo_invitados (
  grupo_id     bigint not null references public.grupos (id) on delete cascade,
  usuario_id   uuid not null references public.perfiles (id) on delete cascade,
  -- Si cambia quien organiza, las invitaciones del anterior dejan de valer.
  invitado_por uuid not null references public.perfiles (id) on delete cascade,
  rechazada    boolean not null default false,
  creado_en    timestamptz not null default now(),
  primary key (grupo_id, usuario_id)
);
create index grupo_invitados_usuario on public.grupo_invitados (usuario_id) where not rechazada;
create index grupo_invitados_por on public.grupo_invitados (invitado_por, creado_en);
alter table public.grupo_invitados enable row level security;
revoke all on public.grupo_invitados from anon, authenticated;

-- Al entrar por otra vía, o si quien organiza dice que no, la invitación abierta sobra.
create function public.olvidar_invitacion_grupo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.estado in ('miembro', 'rechazado') then
    delete from public.grupo_invitados
    where grupo_id = new.grupo_id and usuario_id = new.usuario_id and (new.estado = 'miembro' or not rechazada);
  end if;
  return null;
end;
$$;
revoke all on function public.olvidar_invitacion_grupo() from public, anon, authenticated;
create trigger grupo_miembros_olvidar_invitacion after insert or update of estado on public.grupo_miembros
for each row execute function public.olvidar_invitacion_grupo();

-- Mis conexiones que no están en el grupo ni han pedido plaza. «invitada» no
-- distingue si ha dicho que no ni si la invitación ha caducado: cualquier
-- diferencia delataría el rechazo.
create function public.conexiones_para_grupo(p_grupo bigint)
returns table (id uuid, usuario text, invitada boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario,
    exists (select 1 from public.grupo_invitados i
            where i.grupo_id = g.id and i.usuario_id = p.id and i.invitado_por = g.creador_id)
  from public.grupos g
  join public.interacciones mia on mia.de_id = g.creador_id and mia.tipo = 'juntos'
  join public.perfiles p on p.id = mia.a_id
  where g.id = p_grupo and g.creador_id = (select auth.uid())
    and public.puede_participar(g.creador_id) and public.grupo_vigente(g)
    and not p.es_bot
    and public.son_conexion(g.creador_id, p.id)
    and public.puede_ver(g.creador_id, p.id)
    and not exists (select 1 from public.grupo_miembros m
                    where m.grupo_id = g.id and m.usuario_id = p.id and m.estado in ('miembro', 'pendiente'))
  order by p.usuario
  limit 100;
$$;
revoke all on function public.conexiones_para_grupo(bigint) from public, anon;
grant execute on function public.conexiones_para_grupo(bigint) to authenticated;

create function public.invitar_a_grupo(p_grupo bigint, p_usuario uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtext('invitar_grupo:' || yo::text));
  perform public.bloquear_grupo(p_grupo);
  select * into g from public.grupos where id = p_grupo;
  if g.id is null or g.creador_id is distinct from yo or not public.grupo_vigente(g)
     or not exists (select 1 from public.conexiones_para_grupo(p_grupo) c where c.id = p_usuario) then
    raise exception 'No puedes invitar a esa persona' using errcode = 'insufficient_privilege';
  end if;
  -- Ya invitada (haya respondido o no): no se insiste.
  if exists (select 1 from public.conexiones_para_grupo(p_grupo) c where c.id = p_usuario and c.invitada) then
    return;
  end if;
  if (select count(*) from public.grupo_miembros where grupo_id = p_grupo and estado = 'miembro') >= g.plazas then
    raise exception 'El grupo está completo.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.grupo_invitados where invitado_por = yo and creado_en > now() - interval '24 hours') >= 20 then
    raise exception 'Has invitado a mucha gente hoy. Vuelve mañana.' using errcode = 'P0001';
  end if;
  insert into public.grupo_invitados (grupo_id, usuario_id, invitado_por) values (p_grupo, p_usuario, yo)
  on conflict (grupo_id, usuario_id) do update
    set invitado_por = excluded.invitado_por, rechazada = false, creado_en = now();
  -- Si tiene un bloqueo con alguien de dentro no la verá, y aquí no se dice.
  if not public.bloqueo_en_grupo(p_grupo, p_usuario) then
    perform public.dar_toque(p_usuario, 'grupo');
  end if;
end;
$$;
revoke all on function public.invitar_a_grupo(bigint, uuid) from public, anon;
grant execute on function public.invitar_a_grupo(bigint, uuid) to authenticated;

-- ¿Sigue en pie la invitación? Mismas reglas que entrar con enlace.
create function public.invitacion_en_pie(i public.grupo_invitados)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not i.rechazada and i.creado_en > now() - interval '30 days'
    and public.puede_participar(i.usuario_id)
    and public.puede_participar(i.invitado_por)
    and public.puede_ver(i.usuario_id, i.invitado_por)
    and not public.bloqueo_en_grupo(i.grupo_id, i.usuario_id)
    and exists (select 1 from public.grupos g
                where g.id = i.grupo_id and g.creador_id = i.invitado_por and public.grupo_vigente(g));
$$;
revoke all on function public.invitacion_en_pie(public.grupo_invitados) from public, anon, authenticated;

-- Invitaciones que me han hecho y aún no he respondido.
create function public.mis_invitaciones_grupo()
returns table (id bigint, nombre text, descripcion text, ruta_id text, modo text, ritmo text,
               semana_inicio date, plazas int, ocupadas int, organiza text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.nombre, g.descripcion, g.ruta_id, g.modo, g.ritmo, date_trunc('week', g.fecha_inicio)::date,
         g.plazas::int,
         (select count(*)::int from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro'),
         p.usuario
  from public.grupo_invitados i
  join public.grupos g on g.id = i.grupo_id
  join public.perfiles p on p.id = i.invitado_por
  where i.usuario_id = (select auth.uid()) and public.invitacion_en_pie(i)
  order by i.creado_en desc
  limit 50;
$$;
revoke all on function public.mis_invitaciones_grupo() from public, anon;
grant execute on function public.mis_invitaciones_grupo() to authenticated;

create function public.responder_invitacion_grupo(p_grupo bigint, p_aceptar boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  i public.grupo_invitados;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  perform public.bloquear_grupo(p_grupo);
  select * into i from public.grupo_invitados where grupo_id = p_grupo and usuario_id = yo;
  if i.grupo_id is null or not public.invitacion_en_pie(i) then
    raise exception 'Esa invitación ya no vale' using errcode = 'insufficient_privilege';
  end if;
  if not coalesce(p_aceptar, false) then
    update public.grupo_invitados set rechazada = true where grupo_id = p_grupo and usuario_id = yo;
    return;
  end if;
  if (select count(*) from public.grupo_miembros where grupo_id = p_grupo and estado = 'miembro')
     >= (select g.plazas from public.grupos g where g.id = p_grupo) then
    raise exception 'El grupo está completo.' using errcode = 'P0001';
  end if;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (p_grupo, yo, 'miembro')
  on conflict (grupo_id, usuario_id) do update set estado = 'miembro', creado_en = now();
end;
$$;
revoke all on function public.responder_invitacion_grupo(bigint, boolean) from public, anon;
grant execute on function public.responder_invitacion_grupo(bigint, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Denunciar la ficha del grupo (nombre, descripción y foto)
-- ---------------------------------------------------------------------------
alter table public.denuncias
  add column grupo_id bigint references public.grupos (id) on delete set null,
  add column foto_path text;  -- la foto que tenía el grupo al denunciarlo
create index denuncias_grupo on public.denuncias (grupo_id) where grupo_id is not null;
alter table public.denuncia_mensajes drop constraint denuncia_mensajes_origen_check;
alter table public.denuncia_mensajes add constraint denuncia_mensajes_origen_check
  check (origen in ('chat', 'grupo', 'ficha'));  -- «ficha»: mensaje_id es el id del grupo

create function public.denunciar_grupo(p_grupo bigint, p_motivo text, p_detalle text default '')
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
  if yo is null or g.id is null or g.creador_id = yo or not public.puede_chatear_grupo(p_grupo, yo) then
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
revoke all on function public.denunciar_grupo(bigint, text, text) from public, anon;
grant execute on function public.denunciar_grupo(bigint, text, text) to authenticated;

-- La cola dice de qué grupo es la denuncia, para poder ver su foto.
drop function public.denuncias_pendientes();
create function public.denuncias_pendientes()
returns table (id bigint, denunciado_id uuid, usuario text, motivo text, detalle text,
               texto_denunciado text, pruebas text[], creado_en timestamptz, total_abiertas bigint,
               grupo_id bigint, con_foto boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.denunciado_id, p.usuario, d.motivo, d.detalle, d.texto_denunciado,
         array(select dm.texto from public.denuncia_mensajes dm where dm.denuncia_id = d.id order by dm.creado_en),
         d.creado_en, count(*) over (partition by d.denunciado_id), d.grupo_id, d.foto_path is not null
  from public.denuncias d
  left join public.perfiles p on p.id = d.denunciado_id
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
  order by (d.motivo = 'menor') desc, d.creado_en;
$$;
revoke all on function public.denuncias_pendientes() from public, anon;
grant execute on function public.denuncias_pendientes() to authenticated;

-- ¿Qué fotos de grupo puede ver quien llama? La usa la función «fotos», que firma
-- enlaces cortos. Con quien organiza oculto o bloqueado, la foto no se ve.
create function public.fotos_grupos_visibles(p_ids bigint[])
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
      (public.puede_chatear_grupo(g.id, (select auth.uid()))
       and public.puede_participar(g.creador_id)
       and not public.hay_bloqueo((select auth.uid()), g.creador_id))
      or (public.es_moderador((select auth.uid()))
          and exists (select 1 from public.denuncias d where d.grupo_id = g.id and d.estado = 'pendiente'
                        -- Solo la foto denunciada y de la persona denunciada, no la que haya después.
                        and d.denunciado_id = g.creador_id and d.foto_path = g.foto_path))
    );
$$;
revoke all on function public.fotos_grupos_visibles(bigint[]) from public, anon;
grant execute on function public.fotos_grupos_visibles(bigint[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Descarga de datos
-- ---------------------------------------------------------------------------
-- Igual que en 20261223090000_respuestas_quedada.sql, con las invitaciones a grupos.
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
