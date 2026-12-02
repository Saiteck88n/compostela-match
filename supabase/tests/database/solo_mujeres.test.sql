-- «Solo mujeres» y límite de mensajes sin respuesta.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c7', 'carlos@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d7', 'dani@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, gen text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, genero, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', gen, 'frances', current_date + 20, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a7', 'ana', 'mujer');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b7', 'bea', 'mujer');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c7', 'carlos', 'hombre');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d7', 'dani', 'hombre');

-- Ana activa «solo mujeres».
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select lives_ok($$ update perfiles set solo_mujeres = true where id = '00000000-0000-0000-0000-0000000000a7' $$,
  'Ana activa «solo mujeres»');
reset role;
select ok(puede_ver('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000b7'), 'Ana ve a Bea');
select ok(not puede_ver('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000c7'), 'Ana no ve a Carlos');
select ok(not puede_ver('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000a7'), 'ni Carlos ve a Ana');

-- Un hombre que marca la opción no consigue nada: solo vale con género «mujer».
update perfiles set solo_mujeres = true where id = '00000000-0000-0000-0000-0000000000c7';
select ok(puede_ver('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000d7'),
  'a un hombre la opción no le filtra a nadie');

update perfiles set solo_mujeres = false where id = '00000000-0000-0000-0000-0000000000c7';

-- Grupos y avisos: «solo mujeres» funciona como un bloqueo.
select ok(hay_bloqueo('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000c7'),
  'para los grupos y avisos, Ana y Carlos están separados como si hubiera un bloqueo');

-- Cambiarse de género para colarse no sirve de inmediato.
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select lives_ok($$ update perfiles set genero = 'mujer' where id = '00000000-0000-0000-0000-0000000000c7' $$,
  'Carlos puede cambiar su género');
reset role;
select ok(not puede_ver('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000c7'),
  'pero recién cambiado no cuenta como mujer para el filtro');
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select throws_ok($$ update perfiles set genero = 'hombre' where id = '00000000-0000-0000-0000-0000000000c7' $$,
  'P0001', null, 'y no puede volver a cambiarlo hasta dentro de un mes');
select lives_ok($$ update perfiles set descripcion = 'Hola' where id = '00000000-0000-0000-0000-0000000000c7' $$,
  'el resto del perfil se sigue guardando');

-- Quien cambia de género pierde «solo mujeres».
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
update perfiles set solo_mujeres = true where id = '00000000-0000-0000-0000-0000000000b7';
update perfiles set genero = 'no-binario' where id = '00000000-0000-0000-0000-0000000000b7';
reset role;
select is((select solo_mujeres from perfiles where id = '00000000-0000-0000-0000-0000000000b7'), false,
  'al cambiar de género se desactiva «solo mujeres»');
select ok(not puede_ver('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000b7'),
  'y «no binario» no cuenta como mujer para el filtro de Ana');

update perfiles set solo_mujeres = false where id = '00000000-0000-0000-0000-0000000000a7';
select ok(puede_ver('00000000-0000-0000-0000-0000000000d7', '00000000-0000-0000-0000-0000000000a7'),
  'al quitarla, Ana vuelve a ser visible');

-- Límite de 3 mensajes sin respuesta (Carlos y Dani conectados).
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select decidir('00000000-0000-0000-0000-0000000000d7', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select decidir('00000000-0000-0000-0000-0000000000c7', 'juntos');

select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select enviar_mensaje('00000000-0000-0000-0000-0000000000d7', 'Hola');
select enviar_mensaje('00000000-0000-0000-0000-0000000000d7', '¿Estás?');
select lives_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000d7', '¿Salimos el martes?') $$,
  'hasta 3 mensajes sin respuesta');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000d7', '¿Hola???') $$,
  'P0001', null, 'el cuarto sin respuesta no se envía');

select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select lives_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000c7', '¡Hola! Sí, el martes') $$, 'Dani contesta');
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select lives_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000d7', '¡Genial!') $$,
  'con respuesta, se sigue hablando');

select * from finish();
rollback;
