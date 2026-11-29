-- Latido diario: una tarea de GitHub Actions llama a esta función cada día
-- para que el proyecto gratuito de Supabase no se pause por inactividad.
-- No lee ni devuelve datos de nadie.
create or replace function public.latido()
returns boolean
language sql
stable
set search_path = ''
as $$
  select true;
$$;
revoke all on function public.latido() from public;
grant execute on function public.latido() to anon, authenticated;
