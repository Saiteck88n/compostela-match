-- =============================================================================
-- Seguridad entre peregrinos
--   * «Solo mujeres»: una mujer puede elegir ver y ser vista solo por mujeres.
--     Se trata como un bloqueo implícito (hay_bloqueo), así que vale en todas
--     partes: Descubre, conexiones, chat, fotos, grupos y avisos.
--   * El género lo declara cada persona. Para que no se use para colarse:
--     solo se puede cambiar una vez cada 30 días, y quien lo cambia a «mujer»
--     no cuenta como tal para este filtro hasta pasados 30 días. Al cambiarlo
--     se desactiva «solo mujeres».
--   * Hasta la primera respuesta de la otra persona, como mucho 3 mensajes.
-- =============================================================================

alter table public.perfiles
  add column solo_mujeres boolean not null default false,
  -- Desde cuándo tiene el género actual ('-infinity' = desde el alta).
  add column genero_desde timestamptz not null default '-infinity';
grant update (solo_mujeres) on public.perfiles to authenticated;
grant insert (solo_mujeres) on public.perfiles to authenticated;

create or replace function public.limitar_cambios_genero()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.genero is distinct from old.genero then
    if old.genero_desde > now() - interval '30 days' then
      raise exception 'Solo puedes cambiar el género una vez al mes.' using errcode = 'P0001';
    end if;
    new.genero_desde := now();
    new.solo_mujeres := false;
  else
    new.genero_desde := old.genero_desde;
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_cambios_genero() from public, anon, authenticated;
create trigger perfiles_limitar_cambios_genero
  before update on public.perfiles
  for each row execute function public.limitar_cambios_genero();

-- ¿Cuenta como mujer para el filtro? (género «mujer» desde hace 30 días o desde el alta)
create or replace function public.cuenta_como_mujer(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.perfiles p
                 where p.id = u and p.genero = 'mujer' and p.genero_desde <= now() - interval '30 days');
$$;
revoke all on function public.cuenta_como_mujer(uuid) from public, anon, authenticated;

-- ¿Separa «solo mujeres» a estas dos personas (en cualquier sentido)?
create or replace function public.excluido_solo_mujeres(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles pa, public.perfiles pb
    where pa.id = a and pb.id = b
      and ((pa.solo_mujeres and public.cuenta_como_mujer(a) and not public.cuenta_como_mujer(b))
        or (pb.solo_mujeres and public.cuenta_como_mujer(b) and not public.cuenta_como_mujer(a))));
$$;
revoke all on function public.excluido_solo_mujeres(uuid, uuid) from public, anon, authenticated;

-- «Solo mujeres» funciona como un bloqueo más: así llega a todo lo que ya
-- respeta los bloqueos (puede_ver, grupos, chats de grupo, avisos...).
create or replace function public.hay_bloqueo(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bloqueos
    where (bloqueador_id = a and bloqueado_id = b)
       or (bloqueador_id = b and bloqueado_id = a)
  ) or public.excluido_solo_mujeres(a, b);
$$;
revoke all on function public.hay_bloqueo(uuid, uuid) from public, anon, authenticated;

-- Los avisos usaban la tabla de bloqueos directamente: ahora hay_bloqueo.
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
begin
  if p_de is null or not public.puede_participar(p_de) then
    return;
  end if;
  -- Retención: los avisos enviados se olvidan a los 7 días (también sin pg_cron).
  delete from public.avisos_enviados a where a.creado_en < now() - interval '7 days';
  -- Límite: 60 avisos por hora de quien actúa.
  if (select count(*) from public.avisos_enviados a where a.de_id = p_de and a.creado_en > now() - interval '1 hour') >= 60 then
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
           else pf.aviso_conexiones end);
    continue when not exists (select 1 from public.suscripciones_push s where s.usuario_id = d);
    -- No repetir.
    -- La clave se guarda como hash: no deja ids de quien recibe en claro.
    insert into public.avisos_enviados (clave, de_id)
    values (md5(case p_tipo
              when 'mensaje' then claves[1]
              when 'mensaje_grupo' then 'g:' || v_grupo || ':' || d || ':' || franja
              when 'solicitud' then 's:' || v_grupo || ':' || p_de
              when 'aceptado' then 'a:' || v_grupo || ':' || d
              else 'c:' || least(p_de, d) || ':' || greatest(p_de, d) end), p_de)
    on conflict do nothing;
    if found then
      nuevos := nuevos || d;
    end if;
  end loop;

  return query
    select s.endpoint, s.p256dh, s.auth, s.idioma, p_de,
           (select pf.usuario from public.perfiles pf where pf.id = p_de), v_grupo_nombre, v_grupo
    from public.suscripciones_push s
    where s.usuario_id = any (nuevos);
end;
$$;
revoke all on function public.preparar_aviso(uuid, text, bigint, uuid) from public, anon, authenticated;
grant execute on function public.preparar_aviso(uuid, text, bigint, uuid) to service_role;

create or replace function public.enviar_mensaje(p_a uuid, p_texto text)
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
  -- Candado por emisor (límite exacto) y por pareja (frente a bloqueos).
  perform pg_advisory_xact_lock(hashtext('mensajes:' || yo::text));
  perform public.bloquear_pareja(yo, p_a);
  if not public.pueden_hablar(yo, p_a) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;
  -- Anti-spam: 20 por minuto y 300 al día por persona.
  if (select count(*) from public.mensajes where de_id = yo and creado_en > now() - interval '1 minute') >= 20
     or (select count(*) from public.mensajes where de_id = yo and creado_en > now() - interval '24 hours') >= 300 then
    raise exception 'Vas muy rápido. Espera un poco antes de seguir escribiendo.' using errcode = 'P0001';
  end if;
  -- Hasta la primera respuesta de la otra persona, como mucho 3 mensajes.
  if not exists (select 1 from public.mensajes where de_id = p_a and a_id = yo)
     and (select count(*) from public.mensajes where de_id = yo and a_id = p_a) >= 3 then
    raise exception 'Espera a que te responda: puedes enviar hasta 3 mensajes antes de su primera respuesta.' using errcode = 'P0001';
  end if;

  insert into public.mensajes (de_id, a_id, texto) values (yo, p_a, limpio) returning id into nuevo;
  return nuevo;
end;
$$;
revoke all on function public.enviar_mensaje(uuid, text) from public, anon;
grant execute on function public.enviar_mensaje(uuid, text) to authenticated;
