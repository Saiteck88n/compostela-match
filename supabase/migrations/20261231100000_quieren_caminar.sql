-- =============================================================================
-- «Quieren caminar contigo»: gente que te ha elegido y a la que aún no has
-- respondido, o a la que pasaste (Pase del Camino; gratis en la beta).
--   * Antes de abrir un globo solo se sabe cuántos hay, nunca de quién son.
--   * Solo cuentan los «Caminar juntos» dados desde una app que avisa de que la
--     otra persona puede verlo (`p_avisado`); las versiones antiguas no lo mandan.
--   * Quien elige nunca sabe si se ha abierto su globo ni si se ha dicho que no.
--   * Un «no» dado desde un globo o a una solicitud de chat, o deshacer una
--     conexión, es definitivo.
-- =============================================================================

alter table public.interacciones
  -- En un «juntos»: la otra persona puede verlo en sus globos.
  add column se_ensena boolean not null default false,
  -- En un «pasar» mío: no volver a enseñarme su globo.
  add column sin_globo boolean not null default false;

-- Solicitudes de chat ya ignoradas: tampoco vuelven como globo.
update public.interacciones mia set sin_globo = true
where mia.tipo = 'pasar' and exists (
  select 1 from public.interacciones i
  where i.de_id = mia.a_id and i.a_id = mia.de_id and i.tipo = 'juntos' and i.origen_grupo is not null
);

-- Igual que antes, salvo:
--   * las dos marcas;
--   * el límite: 50 al día pasa a 300, que nadie alcanza a mano y sigue frenando
--     a los programas automáticos (con candado, para que no se salte a la vez);
--   * pasar a quien ya habías decidido se puede siempre, aunque ahora no se vea.
drop function public.decidir(uuid, text);
create function public.decidir(p_otro uuid, p_tipo text, p_avisado boolean default false)
returns boolean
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
  if p_tipo is null or p_tipo not in ('juntos', 'pasar') then
    raise exception 'Decisión no válida' using errcode = 'check_violation';
  end if;
  perform public.bloquear_pareja(yo, p_otro);
  if not (p_tipo = 'pasar' and exists (select 1 from public.interacciones where de_id = yo and a_id = p_otro))
    and (not public.puede_ver(yo, p_otro) or not public.misma_ruta_vigente(yo, p_otro)) then
    raise exception 'Ese perfil ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if p_tipo = 'juntos' then
    -- Siempre después del candado de la pareja.
    perform pg_advisory_xact_lock(hashtextextended('decidir:' || yo::text, 0));
    if (select count(*) from public.interacciones
        where de_id = yo and tipo = 'juntos' and creado_en > now() - interval '24 hours') >= 300 then
      raise exception 'Has elegido a mucha gente hoy. Vuelve mañana.' using errcode = 'P0001';
    end if;
  end if;

  insert into public.interacciones as i (de_id, a_id, tipo, se_ensena)
  values (yo, p_otro, p_tipo, p_tipo = 'juntos' and coalesce(p_avisado, false))
  on conflict (de_id, a_id) do update set
    tipo = excluded.tipo, creado_en = now(), origen_grupo = null, se_ensena = excluded.se_ensena,
    sin_globo = excluded.tipo = 'pasar' and (i.sin_globo or i.tipo = 'juntos');

  return p_tipo = 'juntos' and exists (
    select 1 from public.interacciones
    where de_id = p_otro and a_id = yo and tipo = 'juntos'
  );
end;
$$;
revoke all on function public.decidir(uuid, text, boolean) from public, anon;
grant execute on function public.decidir(uuid, text, boolean) to authenticated;

-- Ignorar una solicitud de chat es definitivo: tampoco vuelve como globo.
create or replace function public.responder_solicitud_chat(p_otro uuid, p_aceptar boolean)
returns boolean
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
  perform public.bloquear_pareja(yo, p_otro);
  if not exists (
    select 1 from public.interacciones i
    where i.de_id = p_otro and i.a_id = yo and i.tipo = 'juntos'
      and public.solicitud_chat_vigente(i.de_id, yo, i.origen_grupo, i.creado_en)
  ) then
    raise exception 'Esa solicitud ya no existe' using errcode = 'no_data_found';
  end if;

  insert into public.interacciones (de_id, a_id, tipo, sin_globo)
  values (yo, p_otro, case when p_aceptar then 'juntos' else 'pasar' end, p_aceptar is not true)
  on conflict (de_id, a_id) do update set tipo = excluded.tipo, creado_en = now(), sin_globo = excluded.sin_globo;

  return p_aceptar and public.son_conexion(yo, p_otro);
end;
$$;

-- Quién espera respuesta mía. Solo para las funciones de abajo.
create function public.globos_de(yo uuid)
returns table (de_id uuid, creado_en timestamptz, pasada boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select i.de_id, i.creado_en, mia.tipo is not null
  from public.interacciones i
  join public.perfiles p on p.id = i.de_id
  left join public.interacciones mia on mia.de_id = yo and mia.a_id = i.de_id
  where i.a_id = yo and i.tipo = 'juntos' and i.se_ensena and i.origen_grupo is null
    and (mia.tipo is null or (mia.tipo = 'pasar' and not mia.sin_globo))
    and p.inactiva_desde is null
    and public.sigue_en_camino(p)
    and public.puede_ver(yo, i.de_id)
    and public.misma_ruta_vigente(yo, i.de_id);
$$;
revoke all on function public.globos_de(uuid) from public, anon, authenticated;

create function public.globos_pendientes()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select least(count(*), 9)::int from public.globos_de((select auth.uid()));
$$;
revoke all on function public.globos_pendientes() from public, anon;
grant execute on function public.globos_pendientes() to authenticated;

-- Abre un globo: siempre el que más tiempo lleva esperando, se toque el que se
-- toque. Hasta que no se responde, sale el mismo.
create function public.abrir_globo()
returns table (
  id                uuid,
  usuario           text,
  edad_tramo        text,
  descripcion       text,
  idiomas           text[],
  modo              text,
  ritmo             text,
  ruta_id           text,
  semana_inicio     date,
  paradas           text[],
  busca             text,
  semanas_coincidencia int,
  idiomas_comunes   text[],
  es_bot            boolean,
  pasada            boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if not public.tiene_premium(yo) then
    raise exception 'Abrir globos forma parte del Pase del Camino.' using errcode = 'P0001';
  end if;
  return query
    select p.id, p.usuario, public.tramo_edad(p.edad), p.descripcion, p.idiomas,
      p.modo, p.ritmo, p.ruta_id, date_trunc('week', p.fecha_inicio)::date,
      p.paradas, p.busca,
      public.semanas_coincidencia(m.fecha_inicio, m.dias, p.fecha_inicio, p.dias),
      array(select unnest(p.idiomas) intersect select unnest(m.idiomas)),
      p.es_bot, g.pasada
    from public.globos_de(yo) g
    join public.perfiles p on p.id = g.de_id
    join public.perfiles m on m.id = yo
    order by g.creado_en, g.de_id
    limit 1;
end;
$$;
revoke all on function public.abrir_globo() from public, anon;
grant execute on function public.abrir_globo() to authenticated;

-- Responde a un globo. Decir que no aquí hace que no vuelva a salir. Pide el
-- Pase, como abrirlo: si no, probando respuestas se sabría de quién es.
create function public.responder_globo(p_otro uuid, p_tipo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  conectados boolean;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if not public.tiene_premium(yo) then
    raise exception 'Abrir globos forma parte del Pase del Camino.' using errcode = 'P0001';
  end if;
  conectados := public.decidir(p_otro, p_tipo, true);
  if p_tipo = 'pasar' then
    update public.interacciones set sin_globo = true
    where de_id = yo and a_id = p_otro;
  end if;
  return conectados;
end;
$$;
revoke all on function public.responder_globo(uuid, text) from public, anon;
grant execute on function public.responder_globo(uuid, text) to authenticated;

-- Descargar mis datos: las decisiones llevan también las dos marcas.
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
    -- Opiniones que has enviado al equipo.
    'opiniones', coalesce((
      select jsonb_agg(jsonb_build_object('texto', o.texto, 'creado_en', o.creado_en) order by o.id)
      from public.opiniones o where o.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
