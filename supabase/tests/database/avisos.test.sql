-- Avisos push: cada uno gestiona sus dispositivos y preferencias; nadie lee los de otros.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(42);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c9', 'carla@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c9', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select lives_ok($$ select registrar_aviso_push('https://fcm.googleapis.com/fcm/send/abc', repeat('p', 40), repeat('a', 16), 'en') $$,
  'Ana activa los avisos en su móvil');
select ok(aviso_push_activo('https://fcm.googleapis.com/fcm/send/abc'), 'y consta como activo');
select throws_ok($$ select * from suscripciones_push $$, '42501', null, 'nadie lee la tabla directamente');
select throws_ok($$ select registrar_aviso_push('http://inseguro.example.com/x', repeat('p', 40), repeat('a', 16), 'es') $$,
  '23514', null, 'solo endpoints https');
select throws_ok($$ select registrar_aviso_push('https://victima.example.com/x', repeat('p', 40), repeat('a', 16), 'es') $$,
  '23514', null, 'solo servicios de push de navegadores');

select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select ok(not aviso_push_activo('https://fcm.googleapis.com/fcm/send/abc'), 'Bea no ve el dispositivo de Ana');
select throws_ok($$ select registrar_aviso_push('https://fcm.googleapis.com/fcm/send/abc', repeat('x', 40), repeat('y', 16), 'es') $$,
  '42501', null, 'Bea no puede quedarse con el dispositivo de Ana');
select lives_ok($$ select borrar_aviso_push('https://fcm.googleapis.com/fcm/send/abc') $$, 'Bea intenta borrarlo');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select ok(aviso_push_activo('https://fcm.googleapis.com/fcm/send/abc'), 'pero sigue siendo de Ana');

select lives_ok($$ update perfiles set aviso_mensajes = false where id = '00000000-0000-0000-0000-0000000000a9' $$,
  'Ana apaga los avisos de mensajes');
select ok((select exportar_mis_datos() -> 'avisos_dispositivos') @> '[{"idioma": "en"}]'::jsonb,
  'sus dispositivos salen en la exportación');
select lives_ok($$ select borrar_aviso_push('https://fcm.googleapis.com/fcm/send/abc') $$, 'Ana desactiva');
select ok(not aviso_push_activo('https://fcm.googleapis.com/fcm/send/abc'), 'y ya no está activo');

-- preparar_aviso: solo para el servidor; comprueba el hecho y no repite.
select lives_ok($$ select registrar_aviso_push('https://fcm.googleapis.com/fcm/send/abc', repeat('p', 40), repeat('a', 16), 'en') $$,
  'Ana vuelve a activar');
select throws_ok($$ select * from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9') $$, '42501', null, 'un usuario no puede llamar a preparar_aviso');
reset role;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'sin conexión mutua no hay aviso');
reset role;
insert into interacciones (de_id, a_id, tipo) values
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9', 'juntos'),
  ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a9', 'juntos');
set local role service_role;
select is((select de_nombre from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9')), 'bea', 'con conexión mutua se avisa a Ana de que es Bea');
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'y no se repite');

-- Mensajes: preferencias y bloqueos de quien recibe.
reset role;
insert into mensajes (de_id, a_id, texto) values
  ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a9', 'hola');
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'mensaje', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'Ana tiene apagados los avisos de mensajes');
reset role;
update perfiles set aviso_mensajes = true where id = '00000000-0000-0000-0000-0000000000a9';
insert into bloqueos (bloqueador_id, bloqueado_id) values
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9');
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'mensaje', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'si Ana bloquea a Bea, no hay aviso');
reset role;
delete from bloqueos;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'mensaje', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 1, 'sin bloqueo y con avisos, sí');
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000a9', 'mensaje', null,
  '00000000-0000-0000-0000-0000000000b9'))::int, 0, 'no se avisa de un mensaje que no existe');

-- Actividad: «más peregrinos en tu etapa», sin nombres, anónimo y uno al día.
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select marcar_etapa_hoy(5);
reset role;
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select marcar_etapa_hoy(5);
reset role;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'etapa', null, null))::int, 0,
  'con solo 2 personas en la etapa no hay aviso (se sabría quién es)');
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'etapa', null, null))::int, 0,
  'y repetir la llamada no sirve para sondear');
reset role;
delete from avisos_enviados;
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select marcar_etapa_hoy(5);
reset role;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'etapa', null, null)
  where de_nombre is null)::int, 1, 'con 3, Ana (con avisos) recibe el aviso sin el nombre de Bea');
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000c9', 'etapa', null, null))::int, 0,
  'como mucho uno al día por persona');
reset role;
select ok((select bool_and(actividad) from avisos_enviados where creado_en > now() - interval '1 minute'
  and de_id in ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000c9')),
  'los avisos de actividad no gastan el cupo de mensajes');
delete from avisos_enviados;
update perfiles set aviso_actividad = false where id = '00000000-0000-0000-0000-0000000000a9';
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'etapa', null, null))::int, 0,
  'respeta la preferencia de Ana');
reset role;
delete from avisos_enviados;
update perfiles set aviso_actividad = true where id = '00000000-0000-0000-0000-0000000000a9';
update perfiles set visible = false where id = '00000000-0000-0000-0000-0000000000b9';
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'etapa', null, null))::int, 0,
  'quien no se deja ver no genera avisos');
reset role;
delete from avisos_enviados;
update perfiles set visible = true where id = '00000000-0000-0000-0000-0000000000b9';
insert into bloqueos (bloqueador_id, bloqueado_id) values
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9');
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'etapa', null, null))::int, 0,
  'ni a quien la ha bloqueado');

-- Globos: «alguien quiere caminar contigo», sin decir quién.
reset role;
delete from avisos_enviados;
delete from bloqueos;
delete from interacciones;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'sin haberla elegido no hay aviso de globo');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select decidir('00000000-0000-0000-0000-0000000000a9', 'juntos');
reset role;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'ni desde una app que no avisa de que se puede ver');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select decidir('00000000-0000-0000-0000-0000000000a9', 'juntos', true);
reset role;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9') where de_id is null and de_nombre is null)::int, 1,
  'al elegir a Ana le llega un aviso sin decir quién es');
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'repetir no vuelve a avisar');
reset role;
select ok((select bool_and(actividad) from avisos_enviados), 'los avisos de globos no gastan el cupo de mensajes');
delete from avisos_enviados where clave <> md5('gl:' || '00000000-0000-0000-0000-0000000000a9' || ':' || hoy());
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'como mucho un aviso de globos al día');
reset role;
delete from avisos_enviados;
insert into bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9');
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'ni de alguien a quien ha bloqueado');
reset role;
delete from bloqueos;
-- Bloquear borra la elección: Bea vuelve a elegirla.
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select decidir('00000000-0000-0000-0000-0000000000a9', 'juntos', true);
reset role;
delete from avisos_enviados;
update perfiles set aviso_conexiones = false where id = '00000000-0000-0000-0000-0000000000a9';
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'respeta la preferencia de Ana');
reset role;
delete from avisos_enviados;
update perfiles set aviso_conexiones = true where id = '00000000-0000-0000-0000-0000000000a9';
insert into interacciones (de_id, a_id, tipo, sin_globo) values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9', 'pasar', true);
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'ni si Ana ya dijo que no desde un globo');
reset role;
delete from avisos_enviados;
update interacciones set sin_globo = false where de_id = '00000000-0000-0000-0000-0000000000a9';
insert into avisos_enviados (clave, de_id, actividad) select 'tope' || n, '00000000-0000-0000-0000-0000000000b9', true from generate_series(1, 60) n;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'tope de avisos por hora de quien elige');
reset role;
delete from avisos_enviados;
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 1, 'si Ana solo la pasó en Descubre, sí se entera');
reset role;
delete from avisos_enviados;
update interacciones set tipo = 'juntos' where de_id = '00000000-0000-0000-0000-0000000000a9';
set local role service_role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'globo', null, '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'si ya han conectado, no hay aviso de globo');

select * from finish();
rollback;
