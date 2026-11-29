-- El latido diario funciona sin sesión y no devuelve datos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(1);
set local role anon;
select is(latido(), true, 'cualquiera puede dar el latido (no devuelve datos)');
select * from finish();
rollback;
