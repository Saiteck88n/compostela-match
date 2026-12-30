-- El nombre se elige al crear el perfil y después no se cambia, para que nadie
-- se haga pasar por otra persona ni «desaparezca» tras una denuncia. Si tiene
-- un error, lo corrige el equipo (derecho de rectificación).
create function public.nombre_fijo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    raise exception 'El nombre no se puede cambiar.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.nombre_fijo() from public, anon, authenticated;

create trigger nombre_fijo before update on public.perfiles
  for each row when (new.usuario is distinct from old.usuario)
  execute function public.nombre_fijo();
