-- =============================================================================
-- Puente con WhatsApp y recuento honesto de la ruta
--   * Quien organiza un grupo puede poner el enlace de invitación de su grupo
--     de WhatsApp; solo lo ven los miembros. No competimos con WhatsApp: le
--     damos el paso cuando el grupo ya se conoce.
--   * recuento_ruta(): cuántas personas hay en tu ruta con el viaje en curso o
--     por venir, y cuántas coinciden con tus fechas. Solo números (sin bots).
-- =============================================================================

alter table public.grupos add column enlace_whatsapp text
  check (enlace_whatsapp is null or enlace_whatsapp ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]{10,40}$');

create or replace function public.poner_enlace_grupo(p_grupo bigint, p_enlace text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  limpio text := nullif(btrim(coalesce(p_enlace, '')), '');
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  perform public.bloquear_grupo(p_grupo);
  if not exists (
    select 1 from public.grupos g
    where g.id = p_grupo and g.creador_id = yo and public.grupo_vigente(g)
  ) or not public.puede_participar(yo) then
    raise exception 'Solo quien organiza el grupo puede poner el enlace' using errcode = 'insufficient_privilege';
  end if;
  update public.grupos set enlace_whatsapp = limpio where id = p_grupo;
end;
$$;
revoke all on function public.poner_enlace_grupo(bigint, text) from public, anon;
grant execute on function public.poner_enlace_grupo(bigint, text) to authenticated;

drop function if exists public.mis_grupos();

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
  enlace_whatsapp text    -- solo para miembros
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
    case when yo.estado = 'miembro' and public.puede_participar(yo.usuario_id) then g.enlace_whatsapp end
  from public.grupo_miembros yo
  join public.grupos g on g.id = yo.grupo_id
  where yo.usuario_id = (select auth.uid()) and yo.estado in ('pendiente', 'miembro')
  order by (yo.estado = 'miembro') desc, g.fecha_inicio nulls last, g.id;
$$;
revoke all on function public.mis_grupos() from public, anon;
grant execute on function public.mis_grupos() to authenticated;

create or replace function public.recuento_ruta()
returns table (en_ruta int, coinciden int)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles where id = (select auth.uid())
  )
  select
    count(*)::int,
    count(*) filter (where public.semanas_coincidencia(yo.fecha_inicio, yo.dias, p.fecha_inicio, p.dias) > 0)::int
  from public.perfiles p, yo
  where p.ruta_id = yo.ruta_id
    and p.id <> yo.id
    and not p.es_bot
    and public.puede_ver(yo.id, p.id)
    and (p.fecha_inicio is null or p.fecha_inicio + p.dias >= current_date);
$$;
revoke all on function public.recuento_ruta() from public, anon;
grant execute on function public.recuento_ruta() to authenticated;
