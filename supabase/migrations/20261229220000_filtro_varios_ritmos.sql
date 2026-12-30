-- =============================================================================
-- Descubre: se pueden marcar varios ritmos a la vez (p_ritmos).
--   * Lo demás es igual que en 20261229200000. La edad sigue yendo por tramos,
--     nunca por la edad exacta.
--   * p_ritmo se queda para las apps ya instaladas.
-- =============================================================================

drop function if exists public.descubrir_perfiles(int, text, text[], text, text, text[]);
create function public.descubrir_perfiles(
  p_limite  int default 50,
  p_genero  text default null,
  p_edades  text[] default null,
  p_modo    text default null,
  p_ritmo   text default null,
  p_idiomas text[] default null,
  p_ritmos  text[] default null
)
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
      cardinality(array(select unnest(p.paradas) intersect select unnest(yo.paradas))) as paradas_comunes
    from public.perfiles p, yo
    where public.puede_ver(yo.id, p.id)
      and p.inactiva_desde is null
      -- Filtros: sin valor (o con la lista vacía) no quitan a nadie.
      and (p_genero is null or (
        p_genero in ('mujer', 'hombre')
        and p.genero = p_genero
        and p.en_filtro_genero is true
        and p.genero_desde <= now() - interval '30 days'
      ))
      and (coalesce(cardinality(p_edades), 0) = 0 or public.tramo_edad(p.edad) = any (p_edades))
      and (p_modo is null or p.modo = p_modo)
      and (p_ritmo is null or p.ritmo = p_ritmo)
      and (coalesce(cardinality(p_ritmos), 0) = 0 or p.ritmo = any (p_ritmos))
      and (coalesce(cardinality(p_idiomas), 0) = 0 or p.idiomas && p_idiomas)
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
    false,
    c.es_bot
  from candidatos c
  -- Primero tu ruta; luego el resto, por afinidad.
  order by (c.ruta_id = (select ruta_id from yo)) desc, (cardinality(c.comunes) > 0) desc,
           puntuacion desc, c.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 80);
$$;
revoke all on function public.descubrir_perfiles(int, text, text[], text, text, text[], text[]) from public, anon;
grant execute on function public.descubrir_perfiles(int, text, text[], text, text, text[], text[]) to authenticated;
