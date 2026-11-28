-- Tests del chat 1 a 1 entre conexiones.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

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

-- Ana y Bea conectan; Carla no conecta con nadie.
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select decidir('00000000-0000-0000-0000-0000000000b3', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
select decidir('00000000-0000-0000-0000-0000000000a3', 'juntos');

-- ---------------------------------------------------------------------------
-- Enviar
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');

select ok((select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', '  ¡Hola! ¿Salimos juntas de Roncesvalles?  ')) > 0,
  'Ana escribe a Bea, su conexión');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', '   ') $$,
  '23514', null, 'no se envían mensajes vacíos');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', repeat('x', 1001)) $$,
  '23514', null, 'ni de más de 1000 caracteres');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000c3', 'Hola') $$,
  '42501', null, 'no se puede escribir a quien no es conexión');
select throws_ok($$ insert into mensajes (de_id, a_id, texto)
  values ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-0000000000b3', 'directo') $$,
  '42501', null, 'los mensajes no se insertan directamente');
select throws_ok($$ insert into mensajes (de_id, a_id, texto)
  values ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000a3', 'suplantado') $$,
  '42501', null, 'ni se pueden suplantar');

-- ---------------------------------------------------------------------------
-- Leer
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b3');

select is((select cuantos from sin_leer() where de_id = '00000000-0000-0000-0000-0000000000a3'), 1::bigint,
  'Bea tiene un mensaje sin leer de Ana');
select is((select texto from conversacion('00000000-0000-0000-0000-0000000000a3')),
  '¡Hola! ¿Salimos juntas de Roncesvalles?', 'Bea lee el mensaje (sin espacios sobrantes)');
select is((select mio from conversacion('00000000-0000-0000-0000-0000000000a3')), false, 'y sabe que no es suyo');
select is((select count(*) from sin_leer())::int, 0, 'al leerlo deja de estar pendiente');
select throws_ok($$ update mensajes set texto = 'editado' $$, '42501', null, 'nadie edita mensajes');
select throws_ok($$ delete from mensajes $$, '42501', null, 'ni los borra');

select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select is((select leido from conversacion('00000000-0000-0000-0000-0000000000b3')), true, 'Ana ve que Bea lo ha leído');

select pg_temp.como('00000000-0000-0000-0000-0000000000c3');
select is((select count(*) from mensajes)::int, 0, 'Carla no ve conversaciones ajenas');
select throws_ok($$ select * from conversacion('00000000-0000-0000-0000-0000000000a3') $$,
  '42501', null, 'ni puede abrir una conversación con quien no es conexión');

-- ---------------------------------------------------------------------------
-- Denunciar un mensaje
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select denunciar_mensaje((select max(id) from mensajes), 'acoso') $$,
  '42501', null, 'nadie denuncia su propio mensaje');

select pg_temp.como('00000000-0000-0000-0000-0000000000b3');
select lives_ok($$ select denunciar_mensaje((select max(id) from mensajes), 'spam', 'Me quiere vender un tour') $$,
  'quien recibe un mensaje puede denunciarlo');
reset role;
select is((select texto_denunciado from denuncias order by id desc limit 1), '¡Hola! ¿Salimos juntas de Roncesvalles?',
  'la denuncia guarda copia del texto para la moderación');

-- ---------------------------------------------------------------------------
-- Anti-spam
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
do $$
begin
  for i in 1..19 loop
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

select is((select count(*) from mensajes)::int, 0, 'tras bloquear, Bea deja de ver la conversación');
select pg_temp.como('00000000-0000-0000-0000-0000000000a3');
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', '¿Por qué?') $$,
  '42501', null, 'y Ana ya no puede escribirle');

-- ---------------------------------------------------------------------------
-- Sin sesión
-- ---------------------------------------------------------------------------
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b3', 'hola') $$,
  '42501', null, 'sin sesión no se envía nada');

select * from finish();
rollback;
