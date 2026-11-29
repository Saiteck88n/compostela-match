-- Tests de la moderación desde la app.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(4);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a6', 'mod@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b6', 'bea@test.local', 'authenticated', 'authenticated');
insert into moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000a6');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select is(soy_moderador(), true, 'una moderadora lo sabe');
select pg_temp.como('00000000-0000-0000-0000-0000000000b6');
select is(soy_moderador(), false, 'el resto no lo es');
select throws_ok($$ select es_moderador('00000000-0000-0000-0000-0000000000a6') $$, '42501', null,
  'y no puede preguntar por otras personas');
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select soy_moderador() $$, '42501', null, 'sin sesión, nada');

select * from finish();
rollback;
