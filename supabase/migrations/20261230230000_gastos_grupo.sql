-- =============================================================================
-- Gastos del grupo: quién ha pagado qué y cuánto le toca a cada persona.
--   * Solo son cuentas: la app no mueve dinero ni guarda datos de pago.
--   * Las ve quien está en el grupo. Los importes no se ocultan entre personas
--     bloqueadas (las cuentas no cuadrarían), pero sí su nombre y lo que escriben.
--   * Si alguien borra su cuenta, sus importes quedan sin nombre y su texto se borra.
--   * Quitar un gasto no lo borra: deja de contar y se ve quién lo ha quitado.
--   * Se borran con el grupo.
-- =============================================================================

-- Una «cuenta» por persona y grupo, para poder quitar a la persona sin
-- descuadrar las cuentas de las demás.
create table public.grupo_cuentas (
  id         bigint generated always as identity primary key,
  grupo_id   bigint not null references public.grupos (id) on delete cascade,
  usuario_id uuid references auth.users (id) on delete set null,
  unique (grupo_id, usuario_id)
);
create index grupo_cuentas_usuario on public.grupo_cuentas (usuario_id);

create table public.grupo_gastos (
  id         bigint generated always as identity primary key,
  grupo_id   bigint not null references public.grupos (id) on delete cascade,
  tipo       text not null check (tipo in ('gasto', 'pago')),
  concepto   text not null check (char_length(concepto) <= 60 and (tipo = 'gasto' or concepto = '')),
  centimos   int not null check (centimos between 1 and 1000000),
  paga       bigint not null references public.grupo_cuentas (id) on delete cascade,
  creado_por uuid references auth.users (id) on delete set null,
  creado_en  timestamptz not null default now(),
  anulado_en  timestamptz,
  anulado_por uuid references auth.users (id) on delete set null
);
create index grupo_gastos_grupo on public.grupo_gastos (grupo_id, id desc);
create index grupo_gastos_paga on public.grupo_gastos (paga);
create index grupo_gastos_autor on public.grupo_gastos (creado_por, creado_en);
create index grupo_gastos_anulado on public.grupo_gastos (anulado_por);

-- El texto se borra con la cuenta de quien lo escribió (o al quitar el gasto).
create function public.vaciar_concepto_gasto()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.creado_por is null or new.anulado_en is not null then
    new.concepto := '';
  end if;
  return new;
end;
$$;
revoke all on function public.vaciar_concepto_gasto() from public, anon, authenticated;
create trigger vaciar_concepto before update on public.grupo_gastos
  for each row execute function public.vaciar_concepto_gasto();

create table public.grupo_gasto_partes (
  gasto_id  bigint not null references public.grupo_gastos (id) on delete cascade,
  cuenta_id bigint not null references public.grupo_cuentas (id) on delete cascade,
  centimos  int not null check (centimos > 0),
  primary key (gasto_id, cuenta_id)
);
create index grupo_gasto_partes_cuenta on public.grupo_gasto_partes (cuenta_id);

alter table public.grupo_cuentas enable row level security;
alter table public.grupo_gastos enable row level security;
alter table public.grupo_gasto_partes enable row level security;
revoke all on public.grupo_cuentas, public.grupo_gastos, public.grupo_gasto_partes from anon, authenticated;

-- Las mismas personas que se ven en la lista del grupo (mis_grupos): así no se
-- nota quién te ha bloqueado o está moderado.
create function public.se_ve_en_grupo(yo uuid, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(u = yo or exists (
    select 1 from public.perfiles p
    where p.id = u and p.visible and not p.oculto_por_moderacion and not public.hay_bloqueo(yo, u)), false);
$$;
revoke all on function public.se_ve_en_grupo(uuid, uuid) from public, anon, authenticated;

-- Cambia con cada apunte: evita apuntar sobre unas cuentas ya viejas (por
-- ejemplo, el mismo pago dos veces desde dos móviles).
create function public.version_gastos(p_grupo bigint)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(max(x.id), 0) || '-' || count(x.anulado_en) from public.grupo_gastos x where x.grupo_id = p_grupo;
$$;
revoke all on function public.version_gastos(bigint) from public, anon, authenticated;

create function public.gastos_grupo(p_grupo bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if not public.puede_leer_grupo(p_grupo, yo) then
    raise exception 'Ya no estás en este grupo' using errcode = 'insufficient_privilege';
  end if;
  insert into public.grupo_cuentas (grupo_id, usuario_id)
  select m.grupo_id, m.usuario_id from public.grupo_miembros m
  where m.grupo_id = p_grupo and m.estado = 'miembro'
    and not exists (select 1 from public.grupo_cuentas c where c.grupo_id = m.grupo_id and c.usuario_id = m.usuario_id)
  on conflict do nothing;

  return jsonb_build_object(
    'version', public.version_gastos(p_grupo),
    'personas', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'yo', coalesce(c.usuario_id = yo, false),
        'nombre', case when public.se_ve_en_grupo(yo, c.usuario_id) then p.usuario end,
        'dentro', public.se_ve_en_grupo(yo, c.usuario_id) and public.es_miembro(p_grupo, c.usuario_id)) order by c.id)
      from public.grupo_cuentas c
      left join public.perfiles p on p.id = c.usuario_id
      where c.grupo_id = p_grupo
        -- Sin gastos solo sale quien está en el grupo y puedes ver.
        and ((public.es_miembro(p_grupo, c.usuario_id) and public.se_ve_en_grupo(yo, c.usuario_id))
             or exists (select 1 from public.grupo_gastos x where x.paga = c.id)
             or exists (select 1 from public.grupo_gasto_partes x where x.cuenta_id = c.id))
    ), '[]'::jsonb),
    'gastos', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', x.id, 'tipo', x.tipo, 'centimos', x.centimos, 'paga', x.paga, 'fecha', x.creado_en,
        'concepto', case when public.se_ve_en_grupo(yo, x.creado_por) then nullif(x.concepto, '') end,
        'autor', case when public.se_ve_en_grupo(yo, x.creado_por) then a.usuario end,
        'lo_apunte_yo', coalesce(x.creado_por = yo, false),
        'anulado', x.anulado_en is not null,
        'anulado_por', case when public.se_ve_en_grupo(yo, x.anulado_por) then b.usuario end,
        'puedo_anular', public.puede_anular_gasto(x, yo),
        'partes', (select jsonb_agg(jsonb_build_object('cuenta', t.cuenta_id, 'centimos', t.centimos) order by t.cuenta_id)
                   from public.grupo_gasto_partes t where t.gasto_id = x.id)) order by x.id desc)
      from public.grupo_gastos x
      left join public.perfiles a on a.id = x.creado_por
      left join public.perfiles b on b.id = x.anulado_por
      where x.grupo_id = p_grupo
    ), '[]'::jsonb));
end;
$$;
revoke all on function public.gastos_grupo(bigint) from public, anon;
grant execute on function public.gastos_grupo(bigint) to authenticated;

-- Lo quita quien lo apuntó, quien organiza y cualquiera a quien le afecte: nadie
-- carga con una deuda falsa. Como queda a la vista quién lo ha quitado, tampoco
-- se puede hacer desaparecer una de verdad.
create function public.puede_anular_gasto(x public.grupo_gastos, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select x.anulado_en is null and public.puede_chatear_grupo(x.grupo_id, u) and (
    coalesce(x.creado_por = u, false)
    or exists (select 1 from public.grupos g where g.id = x.grupo_id and g.creador_id = u)
    or exists (
      select 1 from public.grupo_cuentas c
      where c.usuario_id = u and c.grupo_id = x.grupo_id
        and (c.id = x.paga or exists (select 1 from public.grupo_gasto_partes t where t.gasto_id = x.id and t.cuenta_id = c.id))));
$$;
revoke all on function public.puede_anular_gasto(public.grupo_gastos, uuid) from public, anon, authenticated;

create function public.apuntar_gasto(p_grupo bigint, p_tipo text, p_concepto text, p_centimos int, p_paga bigint, p_cuentas bigint[], p_partes int[], p_version text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  limpio text := case when p_tipo = 'gasto' then trim(regexp_replace(public.limpiar_mensaje(coalesce(p_concepto, '')), '\s+', ' ', 'g')) else '' end;
  todas bigint[] := p_cuentas || p_paga;
  mia bigint;
  nuevo bigint;
begin
  if yo is null or not public.puede_chatear_grupo(p_grupo, yo) then
    raise exception 'Ya no estás en este grupo' using errcode = 'insufficient_privilege';
  end if;
  if p_tipo is null or p_tipo not in ('gasto', 'pago') or p_centimos is null or p_centimos not between 1 and 1000000
     or (p_tipo = 'gasto' and char_length(limpio) not between 1 and 60)
     or p_paga is null or p_cuentas is null or p_partes is null
     or cardinality(p_cuentas) not between 1 and 20 or cardinality(p_cuentas) <> cardinality(p_partes)
     or array_position(p_cuentas, null) is not null or array_position(p_partes, null) is not null
     or cardinality(p_cuentas) <> (select count(distinct q) from unnest(p_cuentas) q)
     or exists (select 1 from unnest(p_partes) q where q < 1)
     or (select sum(q::bigint) from unnest(p_partes) q) <> p_centimos then
    raise exception 'Gasto no válido' using errcode = 'check_violation';
  end if;
  perform pg_advisory_xact_lock(hashtext('gastos_grupo:' || p_grupo::text));
  if p_version is distinct from public.version_gastos(p_grupo) then
    raise exception 'Las cuentas han cambiado mientras tanto. Revísalas y vuelve a intentarlo.' using errcode = 'P0001';
  end if;
  if p_tipo = 'gasto' then
    -- Solo entre quienes están ahora en el grupo y se ven.
    if exists (select 1 from unnest(todas) q where not exists (
        select 1 from public.grupo_cuentas c
        where c.id = q and c.grupo_id = p_grupo and public.es_miembro(p_grupo, c.usuario_id)
          and public.se_ve_en_grupo(yo, c.usuario_id))) then
      raise exception 'Gasto no válido' using errcode = 'check_violation';
    end if;
  else
    -- Un pago lo apunta quien lo hace o quien lo recibe.
    select c.id into mia from public.grupo_cuentas c where c.grupo_id = p_grupo and c.usuario_id = yo;
    if cardinality(p_cuentas) <> 1 or p_cuentas[1] = p_paga or mia is null or not (mia = any (todas))
       or exists (select 1 from unnest(todas) q
                  where not exists (select 1 from public.grupo_cuentas c where c.id = q and c.grupo_id = p_grupo)) then
      raise exception 'Gasto no válido' using errcode = 'check_violation';
    end if;
  end if;
  -- Los quitados también cuentan: apuntar y quitar no se salta los topes.
  if (select count(*) from public.grupo_gastos where grupo_id = p_grupo) >= 300
     or (select count(*) from public.grupo_gastos where grupo_id = p_grupo and creado_por = yo) >= 100 then
    raise exception 'Este grupo ya tiene el máximo de gastos.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.grupo_gastos where creado_por = yo and creado_en > now() - interval '24 hours') >= 50 then
    raise exception 'Has apuntado muchos gastos hoy. Inténtalo mañana.' using errcode = 'P0001';
  end if;
  insert into public.grupo_gastos (grupo_id, tipo, concepto, centimos, paga, creado_por)
  values (p_grupo, p_tipo, limpio, p_centimos, p_paga, yo) returning id into nuevo;
  insert into public.grupo_gasto_partes (gasto_id, cuenta_id, centimos)
  select nuevo, q.cuenta, q.parte from unnest(p_cuentas, p_partes) as q (cuenta, parte);
  return nuevo;
end;
$$;
revoke all on function public.apuntar_gasto(bigint, text, text, int, bigint, bigint[], int[], text) from public, anon;
grant execute on function public.apuntar_gasto(bigint, text, text, int, bigint, bigint[], int[], text) to authenticated;

create function public.anular_gasto(p_gasto bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.grupo_gastos x set anulado_en = now(), anulado_por = (select auth.uid())
  where x.id = p_gasto and public.puede_anular_gasto(x, (select auth.uid()));
  if not found then
    raise exception 'No puedes quitar ese gasto' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function public.anular_gasto(bigint) from public, anon;
grant execute on function public.anular_gasto(bigint) to authenticated;

-- «Descargar mis datos»: también los gastos en los que participas.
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
    -- Opiniones que has enviado al equipo.
    'opiniones', coalesce((
      select jsonb_agg(jsonb_build_object('texto', o.texto, 'creado_en', o.creado_en) order by o.id)
      from public.opiniones o where o.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
