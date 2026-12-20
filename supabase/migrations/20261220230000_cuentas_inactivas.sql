-- Cuentas inactivas.
--
-- Cada persona guarda el día (sin hora) de su última actividad. Una revisión
-- mensual oculta de Descubre a quien lleve 6 meses sin abrir la app; en cuanto
-- vuelve, reaparece. (El aviso por correo y el borrado a los 24 meses llegarán
-- en un paso posterior.)

alter table public.perfiles
  add column if not exists ultima_actividad date not null default current_date,
  add column if not exists inactiva_desde timestamptz;
-- Ninguna de las dos se puede escribir desde la app (los permisos de la tabla
-- son por columna y estas no están concedidas).

/** La app la llama al abrirse: anota el día y quita la marca de inactividad. */
create or replace function public.marcar_actividad()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.perfiles
  set ultima_actividad = current_date, inactiva_desde = null
  where id = (select auth.uid())
    and (ultima_actividad <> current_date or inactiva_desde is not null);
$$;
revoke all on function public.marcar_actividad() from public, anon;
grant execute on function public.marcar_actividad() to authenticated;

/** Revisión mensual: marca como inactivas las cuentas sin actividad en 6 meses. */
create or replace function public.revisar_inactividad()
returns int
language sql
security definer
set search_path = ''
as $$
  with marcadas as (
    update public.perfiles
    set inactiva_desde = now()
    where inactiva_desde is null
      and not es_bot
      and ultima_actividad < current_date - interval '6 months'
    returning 1
  )
  select count(*)::int from marcadas;
$$;
revoke all on function public.revisar_inactividad() from public, anon, authenticated;

-- Descubre no muestra cuentas inactivas.
create or replace function public.descubrir_perfiles(p_limite int default 50)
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
  cerca_hoy         boolean,
  es_bot            boolean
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
    where public.puede_ver(yo.id, p.id)
      and p.inactiva_desde is null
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
    c.cerca,
    c.es_bot
  from candidatos c
  -- Primero quien está hoy cerca (con idioma común), luego el resto.
  -- Primero tu ruta; luego el resto, por afinidad.
  order by (c.ruta_id = (select ruta_id from yo)) desc, (cardinality(c.comunes) > 0) desc, c.cerca desc,
           puntuacion desc, c.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 80);
$$;
revoke all on function public.descubrir_perfiles(int) from public, anon;
grant execute on function public.descubrir_perfiles(int) to authenticated;

-- Tarea mensual (día 1 a las 04:23, si pg_cron está disponible).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('revisar-inactividad', '23 4 1 * *', 'select public.revisar_inactividad()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: programa revisar_inactividad() de otra forma (%).', sqlerrm;
end $$;
