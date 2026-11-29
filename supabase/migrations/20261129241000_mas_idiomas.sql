-- Más idiomas hablados en el perfil: neerlandés, polaco, chino, coreano y
-- japonés (peregrinos frecuentes en el Camino). Mismo catálogo que el
-- cliente (packages/core/src/catalogos.ts, IDIOMAS).
do $$
declare
  r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.perfiles'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) like '%idiomas%'
  loop
    execute format('alter table public.perfiles drop constraint %I', r.conname);
  end loop;
end
$$;

alter table public.perfiles
  add constraint perfiles_idiomas_validos check (
    cardinality(idiomas) between 1 and 14
    and idiomas <@ array['es', 'gl', 'en', 'fr', 'de', 'it', 'pt', 'eu', 'ca', 'nl', 'pl', 'zh', 'ko', 'ja']
  );
