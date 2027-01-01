-- Ficheros que sobran y datos de la cuenta sin límite (revisión de seguridad).

-- ── 1. Fotos que ya no usa nadie ────────────────────────────────────────────
-- Quedan si la cuenta se borra sin pasar por la app (que borra antes las
-- fotos), si una subida se corta a medias o si alguien lanza muchas a la vez
-- para pasar el tope de 12: Storage comprueba el tope antes de guardar.
-- Los ficheros solo se pueden borrar por Storage, así que entran en la misma
-- lista que las retiradas, que se vacía al abrir la cola de moderación.
-- Los selfies de verificación ya tenían su limpieza (selfies_para_borrar).
-- Sin estos índices, mirar si una foto está puesta recorre la tabla entera.
create index perfiles_foto_path on public.perfiles (foto_path) where foto_path is not null;
create index grupos_foto_path on public.grupos (foto_path) where foto_path is not null;

create function public.foto_sobra(p_nombre text, p_desde timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    -- Un día de margen para lo que se está subiendo; ninguno si no hay cuenta.
    (p_desde < now() - interval '1 day'
      or not exists (select 1 from auth.users u where u.id::text = split_part(p_nombre, '/', 1)))
    and not exists (select 1 from public.perfiles p where p.foto_path = p_nombre)
    and not exists (select 1 from public.perfil_fotos f where f.foto_path = p_nombre)
    and not exists (select 1 from public.grupos g where g.foto_path = p_nombre)
    -- Las pruebas de una denuncia sin resolver se conservan mientras exista la
    -- cuenta denunciada. Si la borra, se van sus fotos: también al hacerlo por la app.
    and not exists (select 1 from public.denuncias d where d.estado = 'pendiente' and d.foto_path = p_nombre)
    and not exists (select 1 from public.fotos_denunciadas r where r.estado = 'pendiente' and p_nombre = any (r.rutas));
$$;
revoke all on function public.foto_sobra(text, timestamptz) from public, anon, authenticated;

-- La usan las políticas con las que moderación encuentra y borra ficheros.
create or replace function public.foto_retirada(p_nombre text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.soy_moderador() and (
    exists (select 1 from public.fotos_denunciadas r where r.estado = 'confirmada' and p_nombre = any (r.rutas))
    or exists (
      select 1 from storage.objects o
      where o.bucket_id = 'fotos' and o.name = p_nombre
        and public.foto_sobra(o.name, greatest(o.created_at, o.updated_at))));
$$;

create or replace function public.fotos_por_borrar()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select x.name from (
    select o.name, o.created_at,
      exists (select 1 from public.fotos_denunciadas r where r.estado = 'confirmada' and o.name = any (r.rutas)) as confirmada,
      greatest(o.created_at, o.updated_at) as desde
    from storage.objects o
    where o.bucket_id = 'fotos' and public.soy_moderador()
  ) x
  where x.confirmada or public.foto_sobra(x.name, x.desde)
  -- Las retiradas por moderación, siempre primero.
  order by x.confirmada desc, x.created_at
  limit 100;
$$;

-- ── 2. Datos libres de la cuenta ────────────────────────────────────────────
-- Supabase deja que cada cuenta guarde lo que quiera en user_metadata, sin
-- tope. La app no lo usa: 4 KB sobran para lo que escribe el propio Supabase.
create function public.limitar_datos_de_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if octet_length(new.raw_user_meta_data::text) > 4096 then
    raise exception 'Demasiados datos en la cuenta' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
revoke all on function public.limitar_datos_de_cuenta() from public, anon, authenticated;
create trigger limitar_datos_de_cuenta
  before insert or update of raw_user_meta_data on auth.users
  for each row execute function public.limitar_datos_de_cuenta();
