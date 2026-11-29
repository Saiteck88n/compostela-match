-- =============================================================================
-- Cuántos peregrinos hay hoy en cada etapa de tu ruta
--   * Solo cuenta a quien ha marcado «Hoy estoy en…» hoy (etapa, nunca GPS).
--   * Agregado y anónimo: una etapa solo aparece si hay 3 o más personas
--     (sin contarte a ti), y el número va por tramos (3, 4, 5, 10…, 50+), así
--     no se puede deducir dónde está nadie en concreto.
--   * Sin bots, sin perfiles ocultos ni moderados.
-- =============================================================================

create or replace function public.peregrinos_hoy_por_etapa()
returns table (etapa smallint, cuantos int)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select p.id, p.ruta_id from public.perfiles p
    where p.id = (select auth.uid()) and public.puede_participar(p.id)
  )
  select p.etapa_hoy, public.tramo_recuento(count(*))
  from public.perfiles p, yo
  where p.ruta_id = yo.ruta_id
    and p.id <> yo.id
    and p.etapa_hoy is not null
    and p.etapa_hoy_dia = public.hoy()
    and not p.es_bot
    and p.visible
    and not p.oculto_por_moderacion
    and public.tiene_consentimiento(p.id, 'terminos')
  group by p.etapa_hoy
  having count(*) >= 3
  order by p.etapa_hoy;
$$;
revoke all on function public.peregrinos_hoy_por_etapa() from public, anon;
grant execute on function public.peregrinos_hoy_por_etapa() to authenticated;
