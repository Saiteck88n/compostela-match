-- Peregrinos hoy por etapa: agregado, con 3 o más, sin contarte a ti ni a bots.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c7', 'cris@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d7', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e7', 'eva@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', current_date - 3, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

create or replace function pg_temp.marca(uid uuid, etapa int) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  perform public.marcar_etapa_hoy(etapa);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a7', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b7', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c7', 'cris');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d7', 'dani');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e7', 'eva');

select pg_temp.marca('00000000-0000-0000-0000-0000000000a7', 4);
select pg_temp.marca('00000000-0000-0000-0000-0000000000b7', 4);
select pg_temp.marca('00000000-0000-0000-0000-0000000000c7', 4);

select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is((select count(*) from peregrinos_hoy_por_etapa())::int, 0, 'con 2 más en la etapa no se muestra nada');

select pg_temp.marca('00000000-0000-0000-0000-0000000000d7', 4);
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select results_eq($$ select etapa::int, cuantos from peregrinos_hoy_por_etapa() $$,
  $$ values (4, 3) $$, 'con 3 más, sale la etapa 4 con 3');

-- Un bot no cuenta.
reset role;
update perfiles set es_bot = true where id = '00000000-0000-0000-0000-0000000000d7';
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is((select count(*) from peregrinos_hoy_por_etapa())::int, 0, 'los bots no cuentan');

-- Quien está oculto tampoco.
reset role;
update perfiles set es_bot = false where id = '00000000-0000-0000-0000-0000000000d7';
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
update perfiles set visible = false where id = '00000000-0000-0000-0000-0000000000d7';
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is((select count(*) from peregrinos_hoy_por_etapa())::int, 0, 'quien se oculta no cuenta');

select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is((select count(*) from peregrinos_hoy_por_etapa())::int, 0, 'y oculto tampoco ve el recuento');

select * from finish();
rollback;
