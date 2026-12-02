-- Tests del chat 1 a 1 entre conexiones.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(30);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a3', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b3', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'carla@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a3', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b3', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c3', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select decidir('00000000-0000-0000-0000-0000000000b3', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
select decidir('00000000-0000-0000-0000-0000000000a3', 'juntos');

-- ---------------------------------------------------------------------------
-- Enviar
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');

select ok((select set_config('prueba.msg',
  enviar_mensaje('00000000-0000-0000-0000-0000000000b3', '  ¡Hola! ¿Salimos juntas de Roncesvalles?  ')::text, true))::bigint > 0,
  'Ana escribe a Bea, su conexión');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', '   ') $$,
  '23514', null, 'no se envían mensajes vacíos');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', repeat(chr(8203), 5) || chr(8238)) $$,
  '23514', null, 'ni mensajes hechos solo de caracteres invisibles');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', repeat('x', 1001)) $$,
  '23514', null, 'ni de más de 1000 caracteres');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000c3', 'Hola') $$,
  '42501', null, 'no se puede escribir a quien no es conexión');
select throws_ok($$ insert into mensajes (de_id, a_id, texto)
  values ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 'suplantado') $$,
  '42501', null, 'los mensajes no se insertan directamente (ni se suplantan)');
select throws_ok($$ select * from mensajes $$, '42501', null, 'ni se leen directamente: solo con las funciones');
select is(limpiar_mensaje('hola' || repeat(chr(10), 6) || 'adiós'), 'hola' || chr(10) || chr(10) || 'adiós',
  'como mucho dos saltos de línea seguidos');

-- ---------------------------------------------------------------------------
-- Leer, y marcar como leído aparte
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b3');

select is((select cuantos from sin_leer() where de_id = '00000000-0000-0000-0000-0000000000a3'), 1::bigint,
  'Bea tiene un mensaje sin leer de Ana');
select is((select texto from conversacion('00000000-0000-0000-0000-0000000000a3')),
  '¡Hola! ¿Salimos juntas de Roncesvalles?', 'Bea lee el mensaje (sin espacios sobrantes)');
select is((select mio from conversacion('00000000-0000-0000-0000-0000000000a3')), false, 'y sabe que no es suyo');
select is((select count(*) from sin_leer())::int, 1, 'abrir la conversación no marca como leído por sí solo');
select lives_ok($$ select marcar_leidos('00000000-0000-0000-0000-0000000000a3', current_setting('prueba.msg')::bigint) $$,
  'la app marca como leído al mostrarlo en pantalla');
select is((select count(*) from sin_leer())::int, 0, 'y deja de estar pendiente');
select is((select nombre_conexion('00000000-0000-0000-0000-0000000000a3')), 'ana', 'el nombre lo da el servidor');

select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select is((select leido from conversacion('00000000-0000-0000-0000-0000000000b3')), true, 'Ana ve que Bea lo ha leído');

select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
update perfiles set confirmar_lectura = false where id = '00000000-0000-0000-0000-0000000000b3';
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select is((select leido from conversacion('00000000-0000-0000-0000-0000000000b3')), false,
  'si Bea desactiva las confirmaciones de lectura, Ana no las ve');

select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
select throws_ok($$ select * from conversacion('00000000-0000-0000-0000-0000000000a3') $$,
  '42501', null, 'Carla no puede abrir conversaciones con quien no es conexión');
select is((select nombre_conexion('00000000-0000-0000-0000-0000000000a3')), null::text,
  'ni obtener nombres por esa vía');

-- ---------------------------------------------------------------------------
-- Denunciar mensajes
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select denunciar_mensaje(current_setting('prueba.msg')::bigint, 'acoso') $$,
  '42501', null, 'nadie denuncia su propio mensaje');
select set_config('prueba.msg2', enviar_mensaje('00000000-0000-0000-0000-0000000000b3', 'Mensaje peor')::text, true);

select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
select lives_ok($$ select denunciar_mensaje(current_setting('prueba.msg')::bigint, 'spam', 'Me quiere vender un tour') $$,
  'quien recibe un mensaje puede denunciarlo');
select lives_ok($$ select denunciar_mensaje(current_setting('prueba.msg2')::bigint, 'acoso') $$,
  'y aportar más mensajes aunque ya haya una denuncia abierta');
reset role;
select is((select count(*) from denuncias where denunciante_id = '00000000-0000-0000-0000-0000000000b3')::int, 1,
  'el segundo mensaje no crea otra denuncia (no suma denunciantes)');
select is((select texto from denuncia_mensajes), 'Mensaje peor', 'se añade como prueba a la abierta');
select is((select texto_denunciado from denuncias where denunciante_id = '00000000-0000-0000-0000-0000000000b3'),
  '¡Hola! ¿Salimos juntas de Roncesvalles?', 'la denuncia guarda copia del texto para moderación');

-- ---------------------------------------------------------------------------
-- Anti-spam (Ana ya ha enviado 2; Bea contesta para que no aplique el
-- límite de mensajes sin respuesta)
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
select enviar_mensaje('00000000-0000-0000-0000-0000000000a3', '¡Hola, Ana!');
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
do $$
begin
  for i in 1..18 loop
    perform public.enviar_mensaje('00000000-0000-0000-0000-0000000000b3', 'mensaje ' || i);
  end loop;
end $$;
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', 'uno más') $$,
  'P0001', null, 'como mucho 20 mensajes por minuto');

-- ---------------------------------------------------------------------------
-- Bloquear corta la conversación
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
insert into bloqueos (bloqueador_id, bloqueado_id)
values ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select * from conversacion('00000000-0000-0000-0000-0000000000a3') $$,
  '42501', null, 'tras bloquear, Bea ya no abre la conversación');
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', '¿Por qué?') $$,
  '42501', null, 'y Ana ya no puede escribirle');

-- ---------------------------------------------------------------------------
-- Retención
-- ---------------------------------------------------------------------------
reset role;
update mensajes set creado_en = now() - interval '40 days'
where id = current_setting('prueba.msg')::bigint;
select ok(purgar_mensajes_antiguos() >= 1, 'los mensajes de conexiones que ya no existen se borran a los 30 días');

-- ---------------------------------------------------------------------------
-- Sin sesión
-- ---------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', 'hola') $$,
  '42501', null, 'sin sesión no se envía nada');

select * from finish();
rollback;
