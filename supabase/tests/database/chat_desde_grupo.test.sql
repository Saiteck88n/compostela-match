-- Chat a solas desde un grupo: solo con el «sí» de las dos personas.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(23);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a8', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b8', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c8', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d8', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e8', 'eva@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a8', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b8', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c8', 'carla');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d8', 'dani');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e8', 'eva');

-- Ana crea un grupo; Bea y Carla son integrantes; Dani no.
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select set_config('prueba.g', crear_grupo('Sevilla', '', 'pie', 'moderado', current_date + 20, 5)::text, true);
reset role;
insert into public.grupo_miembros (grupo_id, usuario_id, estado) values
  (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b8', 'miembro'),
  (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c8', 'miembro');

-- Quien no es del grupo no puede proponer.
select pg_temp.como('00000000-0000-0000-0000-0000000000d8');
select throws_ok(format('select proponer_chat(%s, %L)', current_setting('prueba.g'), '00000000-0000-0000-0000-0000000000a8'),
  '42501', null, 'quien no es del grupo no puede proponer');

-- Bea propone a Carla: sin conexión hasta que Carla diga que sí.
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is(proponer_chat(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c8'), false,
  'proponer no conecta por sí solo');
select is((select count(*) from solicitudes_chat())::int, 0, 'quien propone no ve solicitudes');
reset role;
select ok(not son_conexion('00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000c8'),
  'sin el sí de Carla no hay conexión');

select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select grupo from solicitudes_chat() where id = '00000000-0000-0000-0000-0000000000b8'), 'Sevilla',
  'Carla ve la solicitud con el nombre del grupo');
select is(responder_solicitud_chat('00000000-0000-0000-0000-0000000000b8', true), true, 'Carla acepta y quedan conectadas');
select is((select count(*) from solicitudes_chat())::int, 0, 'la solicitud desaparece al responder');
reset role;
select ok(son_conexion('00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000c8'), 'ahora sí son conexión');

-- Ana propone a Carla y Carla ignora: Ana no puede insistir.
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is(proponer_chat(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c8'), false, 'Ana propone');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is(responder_solicitud_chat('00000000-0000-0000-0000-0000000000a8', false), false, 'Carla ignora');
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is(proponer_chat(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c8'), false,
  'volver a proponer no da error (no se entera)');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from solicitudes_chat())::int, 0, 'pero a Carla no le vuelve a llegar');

-- A uno mismo no; responder sin solicitud tampoco.
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select throws_ok(format('select proponer_chat(%s, %L)', current_setting('prueba.g'), '00000000-0000-0000-0000-0000000000b8'),
  '23514', null, 'no se puede proponer a uno mismo');
select throws_ok($$ select responder_solicitud_chat('00000000-0000-0000-0000-0000000000d8', true) $$,
  'P0002', null, 'no se responde a una solicitud que no existe');

-- Si quien propone sale del grupo (o le expulsan), la solicitud desaparece.
reset role;
insert into public.grupo_miembros (grupo_id, usuario_id, estado) values
  (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000d8', 'miembro'),
  (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000e8', 'miembro');
select pg_temp.como('00000000-0000-0000-0000-0000000000d8');
select is(proponer_chat(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b8'), false, 'Dani propone a Bea');
reset role;
update public.grupo_miembros set estado = 'rechazado'
where grupo_id = current_setting('prueba.g')::bigint and usuario_id = '00000000-0000-0000-0000-0000000000d8';
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*) from solicitudes_chat() where id = '00000000-0000-0000-0000-0000000000d8')::int, 0,
  'expulsado: Bea ya no ve su solicitud');
select throws_ok($$ select responder_solicitud_chat('00000000-0000-0000-0000-0000000000d8', true) $$,
  'P0002', null, 'ni la puede aceptar');

-- Un bloqueo posterior borra la solicitud.
select pg_temp.como('00000000-0000-0000-0000-0000000000e8');
select is(proponer_chat(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b8'), false, 'Eva propone a Bea');
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
insert into public.bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000e8');
select is((select count(*) from solicitudes_chat())::int, 0, 'tras bloquear a Eva no queda su solicitud');

-- Sin sesión no se puede usar nada de esto.
reset role;
select ok(not has_function_privilege('anon', 'public.proponer_chat(bigint, uuid)', 'execute')
  and not has_function_privilege('anon', 'public.solicitudes_chat()', 'execute')
  and not has_function_privilege('anon', 'public.responder_solicitud_chat(uuid, boolean)', 'execute'),
  'anon no ejecuta las funciones del chat a solas');

-- Límite diario: 5 propuestas.
reset role;
insert into public.propuestas_chat (de_id) select '00000000-0000-0000-0000-0000000000a8' from generate_series(1, 5);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select throws_ok(format('select proponer_chat(%s, %L)', current_setting('prueba.g'), '00000000-0000-0000-0000-0000000000b8'),
  'P0001', null, 'más de 5 al día no');

-- El registro del límite no se puede leer ni borrar.
select throws_ok($$ select * from propuestas_chat $$, '42501', null, 'nadie lee el registro del límite');
select throws_ok($$ delete from propuestas_chat $$, '42501', null, 'nadie borra el registro del límite');

select * from finish();
rollback;
