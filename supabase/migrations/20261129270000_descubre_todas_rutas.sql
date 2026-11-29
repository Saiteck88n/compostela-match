-- =============================================================================
-- Descubre con gente de todas las rutas
--   Mucha gente duda entre rutas o cambia de idea: Descubre enseña primero a
--   quien hace tu ruta y después al resto (cada tarjeta dice su ruta), y se
--   puede caminar juntos con alguien de otra ruta. Se mantienen visibilidad,
--   bloqueos, moderación y que su viaje no haya terminado.
-- =============================================================================

-- La regla ya no exige la misma ruta: solo que el viaje del otro siga vigente.
-- (Mantiene el nombre porque la usan decidir() y fotos_visibles().)
create or replace function public.misma_ruta_vigente(yo uuid, otro uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles a, public.perfiles b
    where a.id = yo and b.id = otro
      and (b.fecha_inicio is null or b.fecha_inicio + b.dias >= current_date)
  );
$$;
revoke all on function public.misma_ruta_vigente(uuid, uuid) from public, anon, authenticated;

drop function if exists public.descubrir_perfiles(int);

create function public.descubrir_perfiles(p_limite int default 50)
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
