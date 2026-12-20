-- Cuentas inactivas: tras 6 meses sin actividad no salen en Descubre, y al
-- volver reaparecen.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(6);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a6', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b6', 'bea@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id)
  values (uid, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;
select pg_temp.alta('00000000-0000-0000-0000-0000000000a6', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b6', 'bea');

select throws_ok($$ update perfiles set ultima_actividad = '2020-01-01' where id = '00000000-0000-0000-0000-0000000000b6' $$,
  '42501', null, 'nadie puede cambiar su fecha de actividad a mano');

-- Bea lleva 7 meses sin entrar.
reset role;
update public.perfiles set ultima_actividad = current_date - interval '7 months'
where id = '00000000-0000-0000-0000-0000000000b6';
select is(revisar_inactividad(), 1, 'la revisión marca a Bea como inactiva');
select is(revisar_inactividad(), 0, 'y no la vuelve a marcar');

select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000b6')::int, 0,
  'Ana ya no ve a Bea en Descubre');

-- Bea vuelve a abrir la app.
select pg_temp.como('00000000-0000-0000-0000-0000000000b6');
select lives_ok($$ select marcar_actividad() $$, 'Bea abre la app');
select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000b6')::int, 1,
  'y vuelve a salir en Descubre');

select * from finish();
rollback;
