-- =============================================================================
-- Compostela Match · «Hoy estoy en…»
--   * Durante el viaje, cada peregrino puede marcar en qué etapa está hoy (un
--     número de etapa: nunca GPS). Caduca sola al acabar el día.
--   * A quien no es conexión solo se le dice «cerca de ti hoy» (a una etapa o
--     menos), y solo si los dos lo habéis marcado hoy. La etapa exacta solo la
--     ven las conexiones.
--   * Para que nadie localice a otra persona probando etapas, se puede marcar
--     como mucho 3 veces al día.
-- =============================================================================

alter table public.perfiles
  add column etapa_hoy smallint check (etapa_hoy is null or etapa_hoy between 1 and 200),
  add column etapa_hoy_dia date,
  add column cambios_etapa_hoy smallint not null default 0;
-- Sin grant de update: solo se cambia con marcar_etapa_hoy().

-- «Hoy» con una zona horaria fija. current_date depende de la zona horaria de
-- cada sesión (y la petición puede elegirla), así que no sirve para límites
-- diarios: cambiando de zona se reiniciarían.
create or replace function public.hoy()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Madrid')::date;
$$;
revoke all on function public.hoy() from public, anon;
-- Lo usan también triggers que corren con el rol de la persona.
grant execute on function public.hoy() to authenticated;

-- ¿Está su viaje en curso hoy? Solo quien camina puede marcar y ver «cerca».
create or replace function public.de_viaje_hoy(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles p
    where p.id = u and p.fecha_inicio is not null
      and p.fecha_inicio <= public.hoy() and public.hoy() <= p.fecha_inicio + p.dias
  );
$$;
revoke all on function public.de_viaje_hoy(uuid) from public, anon, authenticated;

-- La etapa de hoy, o null si no se marcó hoy.
create or replace function public.etapa_de_hoy(u uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select p.etapa_hoy from public.perfiles p
  where p.id = u and p.etapa_hoy_dia = public.hoy();
$$;
revoke all on function public.etapa_de_hoy(uuid) from public, anon, authenticated;

-- ¿Estáis hoy a una etapa o menos, en la misma ruta?
create or replace function public.cerca_hoy(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(abs(public.etapa_de_hoy(a) - public.etapa_de_hoy(b)) <= 1, false)
     and public.de_viaje_hoy(a) and public.de_viaje_hoy(b)
     and exists (select 1 from public.perfiles x, public.perfiles y
                 where x.id = a and y.id = b and x.ruta_id = y.ruta_id);
$$;
revoke all on function public.cerca_hoy(uuid, uuid) from public, anon, authenticated;

create or replace function public.marcar_etapa_hoy(p_etapa int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  mio public.perfiles;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if p_etapa is not null and p_etapa not between 1 and 200 then
    raise exception 'Etapa no válida' using errcode = 'check_violation';
  end if;
  select * into mio from public.perfiles where id = yo for update;
  if mio.id is null then
    raise exception 'Completa tu perfil' using errcode = 'insufficient_privilege';
  end if;
  if p_etapa is not null and not public.de_viaje_hoy(yo) then
    raise exception 'Podrás marcar tu etapa cuando estés haciendo el Camino (entre tu fecha de salida y el final de tu viaje).'
      using errcode = 'P0001';
  end if;
  -- Quitarla siempre se puede; marcar o cambiarla, 3 veces al día.
  if p_etapa is not null then
    -- El contador solo se reinicia cuando el día guardado ya pasó.
    if mio.etapa_hoy_dia is not null and mio.etapa_hoy_dia >= public.hoy() and mio.cambios_etapa_hoy >= 3 then
      raise exception 'Ya has cambiado tu etapa 3 veces hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
    end if;
    update public.perfiles
    set etapa_hoy = p_etapa,
        cambios_etapa_hoy = case when etapa_hoy_dia is null or etapa_hoy_dia < public.hoy() then 1 else cambios_etapa_hoy + 1 end,
        etapa_hoy_dia = greatest(coalesce(etapa_hoy_dia, public.hoy()), public.hoy())
    where id = yo;
  else
    update public.perfiles set etapa_hoy = null where id = yo;
  end if;
end;
$$;
revoke all on function public.marcar_etapa_hoy(int) from public, anon;
grant execute on function public.marcar_etapa_hoy(int) to authenticated;

-- Mi etapa de hoy (la app la pide aquí en vez de comparar fechas en el móvil).
create or replace function public.mi_etapa_hoy()
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select public.etapa_de_hoy((select auth.uid()));
$$;
revoke all on function public.mi_etapa_hoy() from public, anon;
grant execute on function public.mi_etapa_hoy() to authenticated;

-- ---------------------------------------------------------------------------
-- Límites diarios con «hoy» fijo, y la etapa se borra al cambiar de ruta
-- ---------------------------------------------------------------------------
create or replace function public.limitar_cambios_viaje()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha_inicio is distinct from old.fecha_inicio
     or new.dias is distinct from old.dias
     or new.ruta_id is distinct from old.ruta_id then
    if old.cambios_viaje_dia is null or old.cambios_viaje_dia < public.hoy() then
      new.cambios_viaje := 0;
      new.cambios_viaje_dia := public.hoy();
    end if;
    new.cambios_viaje := new.cambios_viaje + 1;
    if new.cambios_viaje > 5 then
      raise exception 'Has cambiado tu viaje muchas veces hoy. Vuelve a intentarlo mañana.'
        using errcode = 'P0001';
    end if;
    -- Una etapa marcada en otra ruta no significa nada en la nueva.
    if new.ruta_id is distinct from old.ruta_id then
      new.etapa_hoy := null;
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_cambios_viaje() from public, anon, authenticated;

-- Marcar la etapa no cuenta como «actividad» del perfil (no debe subirlo en
-- Descubrir ni delatar que alguien acaba de abrir la app).
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (to_jsonb(new) - array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en'])
     is distinct from (to_jsonb(old) - array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en']) then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Descubrir: añade «cerca de ti hoy» y lo pone primero
-- ---------------------------------------------------------------------------
drop function if exists public.descubrir_perfiles(int);

create function public.descubrir_perfiles(p_limite int default 30)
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
  puntuacion        int,
  cerca_hoy         boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles where id = (select auth.uid())
  ), candidatos as (
    select
      p.*,
      public.semanas_coincidencia(yo.fecha_inicio, yo.dias, p.fecha_inicio, p.dias) as coincide,
      array(select unnest(p.idiomas) intersect select unnest(yo.idiomas)) as comunes,
      (p.ritmo = yo.ritmo) as mismo_ritmo,
      (p.modo = yo.modo) as mismo_modo,
      cardinality(array(select unnest(p.paradas) intersect select unnest(yo.paradas))) as paradas_comunes,
      public.cerca_hoy(yo.id, p.id) as cerca
    from public.perfiles p, yo
    where p.ruta_id = yo.ruta_id
      and public.puede_ver(yo.id, p.id)
      and (p.fecha_inicio is null or p.fecha_inicio + p.dias >= current_date)
      and not exists (
        select 1 from public.interacciones i where i.de_id = yo.id and i.a_id = p.id
      )
  )
  select
    c.id, c.usuario, public.tramo_edad(c.edad), c.descripcion, c.idiomas,
    c.modo, c.ritmo, c.ruta_id, date_trunc('week', c.fecha_inicio)::date,
    c.paradas, c.busca, c.coincide, c.comunes,
    least(99,
      10
      + least(c.coincide, 4) * 10
      + case when cardinality(c.comunes) > 0 then 20 else 0 end
      + case when c.mismo_ritmo then 15 else 0 end
      + case when c.mismo_modo then 10 else 0 end
      + least(c.paradas_comunes, 2) * 2
    )::int as puntuacion,
    c.cerca
  from candidatos c
  -- Primero quien está hoy cerca (con idioma común), luego el resto.
  order by (cardinality(c.comunes) > 0) desc, c.cerca desc, puntuacion desc, c.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 30), 1), 50);
$$;
revoke all on function public.descubrir_perfiles(int) from public, anon;
grant execute on function public.descubrir_perfiles(int) to authenticated;

-- ---------------------------------------------------------------------------
-- Mis conexiones: añade la etapa de hoy (solo si la marcó hoy)
-- ---------------------------------------------------------------------------
drop function if exists public.mis_conexiones();

create function public.mis_conexiones()
returns table (
  id               uuid,
  usuario          text,
  edad             smallint,
  descripcion      text,
  idiomas          text[],
  modo             text,
  ritmo            text,
  ruta_id          text,
  fecha_inicio     date,
  dias             smallint,
  conectados_desde timestamptz,
  etapa_hoy        smallint
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, p.edad, p.descripcion, p.idiomas, p.modo, p.ritmo,
         p.ruta_id, p.fecha_inicio, p.dias,
         greatest(mio.creado_en, suyo.creado_en),
         public.etapa_de_hoy(p.id)
  from public.interacciones mio
  join public.interacciones suyo
    on suyo.de_id = mio.a_id and suyo.a_id = mio.de_id and suyo.tipo = 'juntos'
  join public.perfiles p on p.id = mio.a_id
  where mio.de_id = (select auth.uid())
    and mio.tipo = 'juntos'
    and public.puede_ver(mio.de_id, p.id)
    and public.son_conexion(mio.de_id, p.id)
  order by 11 desc;
$$;
revoke all on function public.mis_conexiones() from public, anon;
grant execute on function public.mis_conexiones() to authenticated;

-- Crear grupo: el límite diario también con «hoy» fijo.
create or replace function public.crear_grupo(
  p_nombre text, p_descripcion text, p_modo text, p_ritmo text, p_fecha date, p_plazas int
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  nombre text := regexp_replace(public.limpiar_mensaje(p_nombre), '\s+', ' ', 'g');
  descripcion text := public.limpiar_mensaje(p_descripcion);
  mio public.perfiles;
  nuevo bigint;
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil y hazlo visible para crear grupos' using errcode = 'insufficient_privilege';
  end if;
  if char_length(nombre) = 0 or char_length(nombre) > 40 or char_length(descripcion) > 240
     or p_modo not in ('pie', 'bici') or p_ritmo not in ('tranquilo', 'moderado', 'rapido')
     or p_plazas is null or p_plazas not between 2 and 10
     or (p_fecha is not null and (p_fecha < current_date or p_fecha > current_date + 365)) then
    raise exception 'Revisa los datos del grupo' using errcode = 'check_violation';
  end if;

  perform pg_advisory_xact_lock(hashtext('crear_grupo:' || yo::text));
  if (select count(*) from public.grupos g where g.creador_id = yo and public.grupo_vigente(g)) >= 3 then
    raise exception 'Ya organizas 3 grupos. Cierra alguno antes de crear otro.' using errcode = 'P0001';
  end if;
  select * into mio from public.perfiles where id = yo;
  if mio.grupos_creados_dia is not null and mio.grupos_creados_dia >= public.hoy() and mio.grupos_creados >= 5 then
    raise exception 'Has creado muchos grupos hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
  end if;
  update public.perfiles
  set grupos_creados = case when grupos_creados_dia is null or grupos_creados_dia < public.hoy() then 1 else grupos_creados + 1 end,
      grupos_creados_dia = greatest(coalesce(grupos_creados_dia, public.hoy()), public.hoy())
  where id = yo;

  -- El grupo hereda la ruta y la duración del viaje de quien lo crea.
  insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, fecha_inicio, dias, plazas)
  values (yo, nombre, descripcion, p_modo, p_ritmo, mio.ruta_id, p_fecha, mio.dias, p_plazas)
  returning id into nuevo;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (nuevo, yo, 'miembro');
  return nuevo;
end;
$$;
revoke all on function public.crear_grupo(text, text, text, text, date, int) from public, anon;
grant execute on function public.crear_grupo(text, text, text, text, date, int) to authenticated;
