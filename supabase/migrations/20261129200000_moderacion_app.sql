-- =============================================================================
-- Compostela Match · Moderación desde la app
--   La app necesita saber si la persona con sesión es moderadora para enseñarle
--   la cola de denuncias. Solo responde sobre una misma (sin oráculo sobre
--   quién modera). Nombrar moderadores sigue siendo solo por SQL.
-- =============================================================================
create or replace function public.soy_moderador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.es_moderador((select auth.uid()));
$$;
revoke all on function public.soy_moderador() from public, anon;
grant execute on function public.soy_moderador() to authenticated;
