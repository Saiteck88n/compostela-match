-- =============================================================================
-- Grupos: presentación al pedir plaza
--   * Quien pide plaza puede escribir unas líneas (máx. 280) para presentarse.
--   * Solo la ve quien organiza, mientras la solicitud está pendiente. Al
--     aceptarla o rechazarla se borra (no hace falta guardarla).
-- =============================================================================

alter table public.grupo_miembros
  add column presentacion text not null default '' check (char_length(presentacion) <= 280);

-- Al responder la solicitud, la presentación ya no hace falta.
create or replace function public.olvidar_presentacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.estado = 'pendiente' and new.estado <> 'pendiente' then
    new.presentacion := '';
  end if;
  return new;
end;
$$;
revoke execute on function public.olvidar_presentacion() from public, anon, authenticated;
create trigger grupo_miembros_olvidar_presentacion
  before update of estado on public.grupo_miembros
  for each row execute function public.olvidar_presentacion();

-- Pedir plaza, ahora con presentación opcional.
drop function public.solicitar_unirse(bigint);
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
  -- deducir nada de quién está dentro. La ruta ya no limita: se puede pedir
  -- plaza en un grupo de otra ruta (quien organiza decide).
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
  insert into public.grupo_miembros (grupo_id, usuario_id, estado, presentacion)
  values (p_grupo, yo, 'pendiente', btrim(coalesce(p_presentacion, '')));
end;
$$;
revoke all on function public.solicitar_unirse(bigint, text) from public, anon;
grant execute on function public.solicitar_unirse(bigint, text) to authenticated;

-- Solicitudes (para quien organiza), con la presentación.
drop function public.solicitudes_grupo(bigint);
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
  presentacion         text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, public.tramo_edad(p.edad), p.descripcion, p.idiomas, p.modo, p.ritmo,
         public.semanas_coincidencia(g.fecha_inicio, g.dias, p.fecha_inicio, p.dias), m.creado_en,
         m.presentacion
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

-- Descargar mis datos: añade la presentación de las solicitudes pendientes.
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
    'avisos_dispositivos', coalesce((
      select jsonb_agg(jsonb_build_object('idioma', s.idioma, 'desde', s.creado_en) order by s.id)
      from public.suscripciones_push s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
