-- Planes: en la beta todos tienen Premium; los derechos no se escriben desde la app.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(11);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'bea@test.local', 'authenticated', 'authenticated');

insert into public.derechos (usuario_id, plan, valido_hasta, origen)
values ('00000000-0000-0000-0000-0000000000b7', 'premium', now() + interval '30 days', 'regalo');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is(mi_plan() ->> 'plan', 'premium', 'en la beta, Premium para todos');
select is((mi_plan() ->> 'beta')::boolean, true, 'y se dice que es por la beta');
select is((select count(*)::int from derechos), 0, 'Ana no ve los derechos de Bea');
select throws_ok(
  $$ insert into derechos (usuario_id, plan, valido_hasta, origen)
     values ('00000000-0000-0000-0000-0000000000a7', 'premium', now() + interval '1 year', 'yo') $$,
  '42501', null, 'nadie se da Premium desde la app');
select throws_ok($$ select tiene_premium('00000000-0000-0000-0000-0000000000a7') $$,
  '42501', null, 'tiene_premium no se llama desde la app');

select throws_ok($$ update derechos set valido_hasta = now() + interval '9 years' $$,
  '42501', null, 'nadie alarga un pase desde la app');

select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select is((mi_plan() ->> 'beta')::boolean, false, 'con un pase de verdad, no cuenta como beta');
select is((select count(*)::int from derechos), 1, 'Bea ve su pase');
select throws_ok($$ delete from derechos $$, '42501', null, 'ni lo borra');
select is(jsonb_array_length(exportar_mis_datos() -> 'pases'), 1, 'el pase sale en «Descargar mis datos»');

reset role;
set local role anon;
select throws_ok($$ select mi_plan() $$, '42501', null, 'sin sesión no hay mi_plan');

select * from finish();
rollback;
