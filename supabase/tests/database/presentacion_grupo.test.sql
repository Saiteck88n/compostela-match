-- Presentación al pedir plaza: la ve quien organiza y se borra al responder.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(7);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a6', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b6', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c6', 'carla@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', current_date + 20, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a6', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b6', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c6', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select set_config('prueba.g', crear_grupo('Meseta', '', 'pie', 'tranquilo', current_date + 21, 4)::text, true);

select pg_temp.como('00000000-0000-0000-0000-0000000000b6');
select lives_ok(format($$ select solicitar_unirse(%s, '  Hola, salgo de León y voy despacio  ') $$, current_setting('prueba.g')),
  'Bea pide plaza con una presentación');
select throws_ok(format($$ select solicitar_unirse(%s, repeat('x', 281)) $$, current_setting('prueba.g')),
  'P0001', null, 'ni con una presentación de más de 280 caracteres (aunque ya esté pendiente)');

select pg_temp.como('00000000-0000-0000-0000-0000000000c6');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), 'Carla pide plaza sin presentación');

select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select is((select presentacion from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000b6'),
  'Hola, salgo de León y voy despacio', 'Ana (organiza) ve la presentación, sin espacios de más');
select is((select presentacion from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000c6'), '', 'la de Carla va vacía');

select lives_ok(format($$ select responder_solicitud(%s, '00000000-0000-0000-0000-0000000000b6', true) $$,
  current_setting('prueba.g')), 'Ana acepta a Bea');
reset role;
select is((select presentacion from grupo_miembros
           where grupo_id = current_setting('prueba.g')::bigint and usuario_id = '00000000-0000-0000-0000-0000000000b6'),
  '', 'al responder, la presentación se borra');

select * from finish();
rollback;
