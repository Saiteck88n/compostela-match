-- Avisos a quien modera cuando entra una denuncia.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(21);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'mod1@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'mod2@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c7', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d7', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e7', 'eva@test.local', 'authenticated', 'authenticated');
insert into moderadores (usuario_id) values
  ('00000000-0000-0000-0000-0000000000a7'), ('00000000-0000-0000-0000-0000000000b7');
insert into suscripciones_push (usuario_id, endpoint, p256dh, auth) values
  ('00000000-0000-0000-0000-0000000000a7', 'https://fcm.googleapis.com/fcm/send/mod1', repeat('p', 40), repeat('a', 16)),
  ('00000000-0000-0000-0000-0000000000c7', 'https://fcm.googleapis.com/fcm/send/carla', repeat('p', 40), repeat('a', 16));

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.denuncia(de uuid, a uuid) returns void language sql as $$
  insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle) values (de, a, 'acoso', 'texto privado');
$$;

select is(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000c7'), null, 'sin denuncia no hay aviso');

select pg_temp.denuncia('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000d7');
select is(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000d7'), null, 'quien no ha denunciado no provoca avisos');
create temp table r as select preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000c7') j;
select is((select jsonb_array_length(j -> 'correos') from r), 2, 'correo a los dos moderadores');
select ok((select j -> 'correos' from r) @> '["mod1@test.local", "mod2@test.local"]', 'y solo a ellos');
select is((select j -> 'dispositivos' -> 0 ->> 'endpoint' from r), 'https://fcm.googleapis.com/fcm/send/mod1', 'aviso a su móvil');
select is((select jsonb_array_length(j -> 'dispositivos') from r), 1, 'no a los de otras personas');
select is((select (j ->> 'pendientes')::int from r), 1, 'dice cuántas quedan');
select ok((select j::text from r) !~ 'texto privado|0000000000c7|0000000000d7|carla|dani', 'sin nombres, ids ni contenido');
select is(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000c7'), null, 'la misma no avisa dos veces');

select pg_temp.denuncia('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000d7');
select is(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000e7'), null, 'otra en la misma hora espera si la primera sigue sin revisar');
update denuncias set estado = 'descartada' where denunciante_id = '00000000-0000-0000-0000-0000000000c7';
select isnt(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000e7'), null, 'revisada la primera, la nueva avisa');

select deshacer_aviso_denuncia(array(select id from denuncias));
select isnt(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000e7'), null, 'si no salió, se puede reintentar');
update denuncias set estado = 'descartada';

select pg_temp.denuncia('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000a7');
select is(preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000c7') -> 'correos', '["mod2@test.local"]'::jsonb,
  'una denuncia contra un moderador solo llega al otro');

select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is(denuncias_por_revisar(), 0, 'y no cuenta entre las suyas');
select is(mi_aviso_correo(), true, 'los correos vienen activados');
select cambiar_aviso_correo(false);
select is(mi_aviso_correo(), false, 'y se pueden apagar');
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select is(denuncias_por_revisar(), 1, 'el otro moderador la ve pendiente');
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select is(denuncias_por_revisar(), 0, 'quien no modera no sabe cuántas hay');
select throws_ok($$ select cambiar_aviso_correo(true) $$, '42501', null, 'ni puede tocar los correos');
select throws_ok($$ select preparar_aviso_denuncia('00000000-0000-0000-0000-0000000000c7') $$, '42501', null, 'ni leer los correos de quien modera');
select throws_ok($$ select * from denuncias_avisadas $$, '42501', null, 'ni saber qué se ha avisado');

select * from finish();
rollback;
