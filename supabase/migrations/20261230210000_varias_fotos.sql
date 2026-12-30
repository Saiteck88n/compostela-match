-- =============================================================================
-- Hasta 3 fotos más en el perfil, además de la principal
--   * Las ve la misma gente que ve la principal (fotos_visibles), y moderación
--     mientras haya una denuncia pendiente.
--   * La marca de verificado sigue siendo solo de la foto principal.
--   * Los ficheros van a la misma carpeta privada y los firma la función «fotos».
-- =============================================================================

create table public.perfil_fotos (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  orden      smallint not null check (orden between 1 and 3),
  foto_path  text not null unique,
  creado_en  timestamptz not null default now(),
  primary key (usuario_id, orden),
  check (foto_path ~ ('^' || usuario_id::text || '/[A-Za-z0-9_-]{1,64}\.jpg$'))
);
alter table public.perfil_fotos enable row level security;
revoke all on public.perfil_fotos from anon, authenticated;
grant select, delete on public.perfil_fotos to authenticated;
grant insert (usuario_id, orden, foto_path) on public.perfil_fotos to authenticated;

create policy "más fotos: cada persona lee las suyas" on public.perfil_fotos
  for select to authenticated using (usuario_id = (select auth.uid()));
create policy "más fotos: cada persona añade las suyas" on public.perfil_fotos
  for insert to authenticated with check (usuario_id = (select auth.uid()));
create policy "más fotos: cada persona borra las suyas" on public.perfil_fotos
  for delete to authenticated using (usuario_id = (select auth.uid()));

-- Todas las fotos de cada persona, en orden (0 = la principal). La usa la
-- función «fotos», que firma con la clave de servicio solo lo que salga aquí.
create function public.galerias_visibles(p_ids uuid[])
returns table (id uuid, orden int, foto_path text)
language sql
stable
security definer
set search_path = ''
as $$
  with permitidas as (
    select v.id from public.fotos_visibles(p_ids) v
    union
    select d.denunciado_id from public.denuncias d
    where d.denunciado_id = any (p_ids[1:50]) and d.estado = 'pendiente' and public.soy_moderador()
  )
  select p.id, 0, p.foto_path from public.perfiles p join permitidas x on x.id = p.id where p.foto_path is not null
  union all
  select f.usuario_id, f.orden::int, f.foto_path from public.perfil_fotos f join permitidas x on x.id = f.usuario_id
  order by 1, 2;
$$;
revoke all on function public.galerias_visibles(uuid[]) from public, anon;
grant execute on function public.galerias_visibles(uuid[]) to authenticated;

-- Moderación leía cualquier fichero del bucket. Ahora, en directo, solo la foto
-- principal de quien espera su verificación; lo demás pasa por la función.
create function public.foto_por_verificar(p_nombre text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.soy_moderador() and exists (
    select 1 from public.verificaciones v join public.perfiles p on p.id = v.usuario_id
    where v.estado = 'pendiente' and p.foto_path = p_nombre);
$$;
revoke all on function public.foto_por_verificar(text) from public, anon;
grant execute on function public.foto_por_verificar(text) to authenticated;
drop policy "fotos: moderación las ve" on storage.objects;
create policy "fotos: moderación ve las que hay que verificar"
  on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.foto_por_verificar(name));

-- Descargar mis datos: añade las fotos. Lo demás, igual que en 20261229210000.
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
