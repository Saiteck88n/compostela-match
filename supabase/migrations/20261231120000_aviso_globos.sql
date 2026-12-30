-- =============================================================================
-- Aviso «Alguien quiere caminar contigo»: cuando una persona te elige.
--   * Sin nombre: quién es solo se ve abriendo el globo.
--   * Como mucho uno al día por persona y una vez por pareja (7 días).
--   * Usa la preferencia de avisos de conexiones.
-- Igual que en 20261204110000_avisos_actividad.sql, con el tipo 'globo'.
-- =============================================================================

create or replace function public.preparar_aviso(p_de uuid, p_tipo text, p_ref bigint, p_otro uuid)
returns table (endpoint text, p256dh text, auth text, idioma text, de_id uuid, de_nombre text, grupo_nombre text, grupo_id bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  destinos uuid[] := '{}';
  v_grupo bigint;
  v_grupo_nombre text;
  claves text[] := '{}';
  franja text := to_char(date_trunc('hour', now()) + floor(extract(minute from now()) / 10) * interval '10 minutes', 'YYYYMMDDHH24MI');
  d uuid;
  nuevos uuid[] := '{}';
  v_etapa smallint;
begin
  if p_de is null or not public.puede_participar(p_de) then
    return;
  end if;
  -- Retención: los avisos enviados se olvidan a los 7 días (también sin pg_cron).
  delete from public.avisos_enviados a where a.creado_en < now() - interval '7 days';
  -- Límite: 60 avisos por hora de quien actúa.
  if (select count(*) from public.avisos_enviados a
      where a.de_id = p_de and not a.actividad and a.creado_en > now() - interval '1 hour') >= 60 then
    return;
  end if;

  if p_tipo = 'mensaje' then
    -- p_de acaba de escribir a p_otro.
    if exists (select 1 from public.mensajes m
               where m.de_id = p_de and m.a_id = p_otro and m.creado_en > now() - interval '2 minutes') then
      destinos := array[p_otro];
    end if;
    -- Como mucho un aviso cada 10 minutos por conversación.
    claves := array['m:' || p_de || ':' || coalesce(p_otro::text, '') || ':' || franja];
  elsif p_tipo = 'mensaje_grupo' then
    if exists (select 1 from public.grupo_mensajes gm
               where gm.grupo_id = p_ref and gm.de_id = p_de and gm.creado_en > now() - interval '2 minutes')
       and exists (select 1 from public.grupo_miembros x
                   where x.grupo_id = p_ref and x.usuario_id = p_de and x.estado = 'miembro') then
      v_grupo := p_ref;
      select coalesce(array_agg(x.usuario_id), '{}') into destinos from public.grupo_miembros x
      where x.grupo_id = v_grupo and x.estado = 'miembro' and x.usuario_id <> p_de;
    end if;
  elsif p_tipo = 'solicitud' then
    select array[g.creador_id], g.id into destinos, v_grupo from public.grupos g
    join public.grupo_miembros x on x.grupo_id = g.id
    where g.id = p_ref and x.usuario_id = p_de and x.estado = 'pendiente';
  elsif p_tipo = 'aceptado' then
    select array[x.usuario_id], g.id into destinos, v_grupo from public.grupos g
    join public.grupo_miembros x on x.grupo_id = g.id
    where g.id = p_ref and g.creador_id = p_de and x.usuario_id = p_otro and x.estado = 'miembro';
  elsif p_tipo = 'etapa' then
    -- p_de acaba de marcar «Hoy estoy en…»: se avisa, sin decir quién, a
    -- quien camina hoy la misma etapa de su ruta. Solo si p_de se deja ver en
    -- Descubre (si no, el aviso delataría a alguien oculto).
    -- Un solo disparo por persona, día y etapa: repetir la llamada no sirve
    -- para sondear quién llega.
    select yo.etapa_hoy into v_etapa from public.perfiles yo
    where yo.id = p_de and yo.etapa_hoy is not null and yo.etapa_hoy_dia = public.hoy()
      and yo.visible and not yo.oculto_por_moderacion and not yo.es_bot;
    if v_etapa is null then
      return;
    end if;
    insert into public.avisos_enviados (clave, de_id, actividad)
    values (md5('es:' || p_de || ':' || public.hoy() || ':' || v_etapa), p_de, true)
    on conflict do nothing;
    if not found then
      return;
    end if;
    -- Anonimato: solo si en la etapa hay al menos 3 personas (como en
    -- peregrinos_hoy_por_etapa), así quien recibe el aviso no puede saber
    -- quién es.
    if (select count(*) from public.perfiles o, public.perfiles yo
        where yo.id = p_de and o.ruta_id = yo.ruta_id and o.etapa_hoy = v_etapa
          and o.etapa_hoy_dia = public.hoy() and not o.es_bot and o.visible
          and not o.oculto_por_moderacion) < 3 then
      return;
    end if;
    select coalesce(array_agg(o.id), '{}') into destinos
    from (
      select o.id from public.perfiles yo
      join public.perfiles o
        on o.ruta_id = yo.ruta_id and o.etapa_hoy = v_etapa and o.etapa_hoy_dia = public.hoy()
      where yo.id = p_de and o.id <> p_de and not o.es_bot and public.puede_participar(o.id)
      order by random()
      limit 200
    ) o;
  elsif p_tipo = 'globo' then
    -- p_de acaba de elegir a p_otro: se le avisa, sin decir quién, si ese globo
    -- le puede salir (ni conectados, ni bloqueados, ni con un «no» definitivo).
    if not exists (select 1 from public.globos_de(p_otro) g
                   where g.de_id = p_de and g.creado_en > now() - interval '2 minutes') then
      return;
    end if;
    -- Tope por hora de quien elige: nadie llega a mano, frena a los programas.
    if (select count(*) from public.avisos_enviados a
        where a.de_id = p_de and a.actividad and a.creado_en > now() - interval '1 hour') >= 60 then
      return;
    end if;
    -- Una vez por pareja: quitar y volver a poner no sirve para insistir.
    insert into public.avisos_enviados (clave, de_id, actividad)
    values (md5('gp:' || p_de || ':' || p_otro), p_de, true)
    on conflict do nothing;
    if not found then
      return;
    end if;
    destinos := array[p_otro];
  elsif p_tipo = 'conexion' then
    if exists (select 1 from public.interacciones i where i.de_id = p_de and i.a_id = p_otro and i.tipo = 'juntos'
               and i.creado_en > now() - interval '2 minutes')
       and exists (select 1 from public.interacciones i where i.de_id = p_otro and i.a_id = p_de and i.tipo = 'juntos') then
      destinos := array[p_otro];
    end if;
  else
    return;
  end if;

  destinos := array_remove(coalesce(destinos, '{}'), null);
  if cardinality(destinos) = 0 then
    return;
  end if;
  if v_grupo is not null then
    select g.nombre into v_grupo_nombre from public.grupos g where g.id = v_grupo;
  end if;

  foreach d in array destinos loop
    -- Bloqueos en cualquier sentido (incluye «solo mujeres»).
    continue when public.hay_bloqueo(d, p_de);
    -- Preferencias de quien recibe.
    continue when not exists (select 1 from public.perfiles pf where pf.id = d and
      case when p_tipo in ('mensaje', 'mensaje_grupo') then pf.aviso_mensajes
           when p_tipo in ('solicitud', 'aceptado') then pf.aviso_grupos
           when p_tipo = 'etapa' then pf.aviso_actividad
           else pf.aviso_conexiones end);
    continue when not exists (select 1 from public.suscripciones_push s where s.usuario_id = d);
    -- No repetir.
    -- La clave se guarda como hash: no deja ids de quien recibe en claro.
    insert into public.avisos_enviados (clave, de_id, actividad)
    values (md5(case p_tipo
              when 'mensaje' then claves[1]
              when 'mensaje_grupo' then 'g:' || v_grupo || ':' || d || ':' || franja
              when 'solicitud' then 's:' || v_grupo || ':' || p_de
              when 'aceptado' then 'a:' || v_grupo || ':' || d
              -- Como mucho un aviso de actividad al día por persona.
              when 'etapa' then 'e:' || d || ':' || public.hoy()
              -- Como mucho un aviso de globos al día por persona.
              when 'globo' then 'gl:' || d || ':' || public.hoy()
              else 'c:' || least(p_de, d) || ':' || greatest(p_de, d) end), p_de, p_tipo in ('etapa', 'globo'))
    on conflict do nothing;
    if found then
      nuevos := nuevos || d;
    end if;
  end loop;

  return query
    select s.endpoint, s.p256dh, s.auth, s.idioma,
           -- En los avisos de actividad y de globos no va quién es.
           case when p_tipo = 'globo' then null else p_de end,
           case when p_tipo in ('etapa', 'globo') then null
                else (select pf.usuario from public.perfiles pf where pf.id = p_de) end,
           v_grupo_nombre, v_grupo
    from public.suscripciones_push s
    where s.usuario_id = any (nuevos);
end;
$$;
revoke all on function public.preparar_aviso(uuid, text, bigint, uuid) from public, anon, authenticated;
grant execute on function public.preparar_aviso(uuid, text, bigint, uuid) to service_role;

