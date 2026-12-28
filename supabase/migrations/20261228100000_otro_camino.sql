-- =============================================================================
-- Preparar otro Camino
--   * Al terminar un viaje se puede empezar otro: el anterior (ruta, fechas y
--     etapas selladas) pasa a «Tus Caminos» y la credencial de esa ruta queda
--     en blanco. Sin esto, los sellos viejos contarían en el viaje nuevo.
--   * Es tu diario: solo lo ves tú, puedes borrarlo y sale en «Descargar mis
--     datos». Se borra con la cuenta.
-- =============================================================================

create table public.caminos_hechos (
  id           bigint generated always as identity primary key,
  usuario_id   uuid not null references auth.users (id) on delete cascade,
  ruta_id      text not null check (char_length(ruta_id) <= 40),
  desde        smallint not null check (desde between 1 and 200),
  fecha_inicio date,
  dias         smallint,
  etapas       smallint[] not null check (cardinality(etapas) between 1 and 200),
  creado_en    timestamptz not null default now()
);
create index caminos_hechos_usuario on public.caminos_hechos (usuario_id);

alter table public.caminos_hechos enable row level security;
revoke all on public.caminos_hechos from anon, authenticated;
grant select, delete on public.caminos_hechos to authenticated;

create policy "camino: veo los míos"
  on public.caminos_hechos for select to authenticated
  using ((select auth.uid()) = usuario_id);
create policy "camino: borro los míos"
  on public.caminos_hechos for delete to authenticated
  using ((select auth.uid()) = usuario_id);

-- ---------------------------------------------------------------------------
-- Una conexión caduca 7 días después del viaje. Como se calcula con las fechas
-- actuales, al poner fechas nuevas revivirían las de viajes pasados sin que
-- nadie las acepte otra vez: antes de cambiarlas se borran las ya caducadas.
-- Solo con el primer cambio de fechas del día: el perfil se guarda solo, y un
-- despiste corregido enseguida (34 días → 5 → 34) no puede costar conexiones.
-- ---------------------------------------------------------------------------
-- La pone solo el servidor: la app no tiene permiso para escribirla.
alter table public.perfiles add column fechas_cambiadas_dia date;

-- Como en 20261204130000_perfil_verificado.sql, sin contar la columna nueva.
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ignorar constant text[] := array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en',
                                   'aviso_mensajes', 'aviso_grupos', 'aviso_conexiones', 'aviso_actividad',
                                   'verificado', 'verificado_foto', 'fechas_cambiadas_dia'];
begin
  if (to_jsonb(new) - ignorar) is distinct from (to_jsonb(old) - ignorar) then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

create or replace function public.soltar_conexiones_caducadas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.fechas_cambiadas_dia := public.hoy();
  if old.fechas_cambiadas_dia = public.hoy() then
    return new;
  end if;
  -- «before update»: son_conexion() aún ve las fechas de antes.
  delete from public.interacciones i
  using public.interacciones mio, public.interacciones suyo
  where mio.de_id = old.id and mio.tipo = 'juntos'
    and suyo.de_id = mio.a_id and suyo.a_id = mio.de_id and suyo.tipo = 'juntos'
    and not public.son_conexion(mio.de_id, mio.a_id)
    and ((i.de_id = mio.de_id and i.a_id = mio.a_id) or (i.de_id = suyo.de_id and i.a_id = suyo.a_id));
  return new;
end;
$$;
revoke all on function public.soltar_conexiones_caducadas() from public, anon, authenticated;

create trigger perfiles_soltar_conexiones_caducadas
  before update of fecha_inicio, dias on public.perfiles
  for each row
  when (new.fecha_inicio is distinct from old.fecha_inicio or new.dias is distinct from old.dias)
  execute function public.soltar_conexiones_caducadas();

-- Todo o nada: guarda el viaje, vacía la credencial y pone el viaje nuevo. Los
-- límites de fechas (5 cambios al día) y de columnas siguen valiendo.
create or replace function public.empezar_otro_camino(p_ruta text, p_etapa int, p_fecha date, p_dias int, p_visible boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  mio public.perfiles;
  selladas smallint[];
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  select * into mio from public.perfiles where id = yo for update;
  if mio.id is null then
    raise exception 'Completa tu perfil' using errcode = 'insufficient_privilege';
  end if;
  if p_ruta is null or p_etapa is null or p_dias is null or p_visible is null
     or (p_fecha is not null and p_fecha < public.hoy()) then
    raise exception 'Revisa los datos del viaje' using errcode = 'check_violation';
  end if;

  select array_agg(s.etapa order by s.etapa) into selladas
  from public.sellos s where s.usuario_id = yo and s.ruta_id = mio.ruta_id;
  if selladas is not null then
    insert into public.caminos_hechos (usuario_id, ruta_id, desde, fecha_inicio, dias, etapas)
    values (yo, mio.ruta_id, mio.etapa, mio.fecha_inicio, mio.dias, selladas);
    delete from public.sellos s where s.usuario_id = yo and s.ruta_id = mio.ruta_id;
  end if;
  -- Sellos sueltos de la ruta nueva (de otra vez): tampoco cuentan. No se sabe de qué viaje son.
  if p_ruta <> mio.ruta_id then
    select array_agg(s.etapa order by s.etapa) into selladas
    from public.sellos s where s.usuario_id = yo and s.ruta_id = p_ruta;
    if selladas is not null then
      insert into public.caminos_hechos (usuario_id, ruta_id, desde, etapas) values (yo, p_ruta, 1, selladas);
      delete from public.sellos s where s.usuario_id = yo and s.ruta_id = p_ruta;
    end if;
  end if;

  update public.perfiles
  set ruta_id = p_ruta, etapa = p_etapa, fecha_inicio = p_fecha, dias = p_dias, visible = p_visible, etapa_hoy = null
  where id = yo;
end;
$$;
revoke all on function public.empezar_otro_camino(text, int, date, int, boolean) from public, anon;
grant execute on function public.empezar_otro_camino(text, int, date, int, boolean) to authenticated;

-- Descargar mis datos: añade los Caminos guardados. Igual que en 20261226100000.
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
