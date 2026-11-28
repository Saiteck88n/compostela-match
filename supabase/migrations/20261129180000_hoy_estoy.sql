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

-- La etapa de hoy, o null si no se marcó hoy.
create or replace function public.etapa_de_hoy(u uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select p.etapa_hoy from public.perfiles p
  where p.id = u and p.etapa_hoy_dia = current_date;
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
  -- Quitarla siempre se puede; marcar o cambiarla, 3 veces al día.
  if p_etapa is not null then
    if mio.etapa_hoy_dia is not distinct from current_date and mio.cambios_etapa_hoy >= 3 then
      raise exception 'Ya has cambiado tu etapa 3 veces hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
    end if;
    update public.perfiles
    set etapa_hoy = p_etapa,
        cambios_etapa_hoy = case when etapa_hoy_dia is distinct from current_date then 1 else cambios_etapa_hoy + 1 end,
        etapa_hoy_dia = current_date
    where id = yo;
  else
    update public.perfiles set etapa_hoy = null where id = yo;
  end if;
end;
$$;
revoke all on function public.marcar_etapa_hoy(int) from public, anon;
grant execute on function public.marcar_etapa_hoy(int) to authenticated;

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
