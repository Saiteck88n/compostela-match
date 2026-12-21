-- Quedadas: solo entre quien puede hablar, en chat 1 a 1 y en grupos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(43);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a8', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b8', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c8', 'carla@test.local', 'authenticated', 'authenticated');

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

-- Ana y Bea conectan.
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select decidir('00000000-0000-0000-0000-0000000000b8', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select decidir('00000000-0000-0000-0000-0000000000a8', 'juntos');

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select lives_ok($$ select proponer_quedada('00000000-0000-0000-0000-0000000000b8', null,
  '  Iglesia de Sarria  ', now() + interval '1 day', 'Salimos a las 7') $$, 'Ana propone quedar a Bea');
select throws_ok($$ select proponer_quedada('00000000-0000-0000-0000-0000000000c8', null, 'Bar', now() + interval '1 day') $$,
  '42501', null, 'no se puede proponer a quien no es conexión');
select throws_ok($$ select proponer_quedada('00000000-0000-0000-0000-0000000000b8', null, 'Bar', now() + interval '90 days') $$,
  'P0001', null, 'ni a más de 60 días');
select throws_ok($$ select proponer_quedada('00000000-0000-0000-0000-0000000000b8', null, '   ', now() + interval '1 day') $$,
  'P0001', null, 'ni sin sitio');
select throws_ok($$ select * from quedadas $$, '42501', null, 'las tablas no se leen directamente');

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select lugar from quedadas_de('00000000-0000-0000-0000-0000000000a8', null)), 'Iglesia de Sarria',
  'Bea ve la quedada (con el sitio limpio)');
select is((select van from quedadas_de('00000000-0000-0000-0000-0000000000a8', null)), array['ana'],
  'Ana ya va, por proponerla');
select lives_ok(format('select responder_quedada(%s, true)',
  (select id from quedadas_de('00000000-0000-0000-0000-0000000000a8', null))), 'Bea dice que va');
select is((select count(*) from mis_quedadas())::int, 1, 'y le sale en sus próximas quedadas');

-- Novedades: quien no ha respondido se entera de la respuesta hasta que la ve.
select is((select count(*) from respuestas_sin_ver())::int, 0, 'tu propia respuesta no es novedad');
select throws_ok($$ select * from quedada_vistas $$, '42501', null, 'nadie lee cuándo miró cada cual');
select throws_ok($$ select * from quedadas_con_novedad('00000000-0000-0000-0000-0000000000a8') $$, '42501', null,
  'ni las novedades de otra persona');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'Carla no recibe novedades ajenas');
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select cuantas from respuestas_sin_ver() where con_id = '00000000-0000-0000-0000-0000000000b8'), 1,
  'Ana ve que Bea ha contestado');
select marcar_respuestas_vistas('00000000-0000-0000-0000-0000000000b8', null);
select is((select count(*) from respuestas_sin_ver())::int, 0, 'al abrir el chat, deja de ser novedad');
-- now() no avanza dentro de la prueba: se atrasa lo ya guardado.
reset role;
update quedada_vistas set visto_en = visto_en - interval '1 minute';
update quedada_respuestas set creado_en = creado_en - interval '1 minute';
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select responder_quedada((select id from quedadas_de('00000000-0000-0000-0000-0000000000a8', null)), true);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'repetir la misma respuesta no avisa otra vez');
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select responder_quedada((select id from quedadas_de('00000000-0000-0000-0000-0000000000a8', null)), false);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select sum(cuantas) from respuestas_sin_ver())::int, 1, 'pero cambiarla sí');
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select responder_quedada((select id from quedadas_de('00000000-0000-0000-0000-0000000000a8', null)), true);

select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from quedadas_de('00000000-0000-0000-0000-0000000000a8', null))::int, 0,
  'Carla no ve quedadas ajenas');
reset role;
select set_config('prueba.q', (select id from quedadas limit 1)::text, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select throws_ok(format('select responder_quedada(%s, true)', current_setting('prueba.q')),
  '42501', null, 'ni puede responderlas');

-- Si Bea bloquea a Ana, la quedada desaparece para las dos.
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
insert into bloqueos (bloqueador_id, bloqueado_id) values
  ('00000000-0000-0000-0000-0000000000b8', '00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from mis_quedadas())::int, 0, 'tras bloquear, desaparece');

-- Cancelar: solo quien la propuso.
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'y su respuesta deja de ser novedad');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select lives_ok(format('select cancelar_quedada(%s)', current_setting('prueba.q')), 'Carla intenta cancelarla');
reset role;
select is((select cancelada_en from quedadas where id = current_setting('prueba.q')::bigint), null::timestamptz,
  'pero solo quien la propone puede cancelar');
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select lives_ok(format('select cancelar_quedada(%s)', current_setting('prueba.q')), 'Ana cancela su quedada');
reset role;
select ok((select cancelada_en is not null from quedadas where id = current_setting('prueba.q')::bigint),
  'queda marcada como cancelada (cuenta para el límite diario)');

-- Grupos: la ven los miembros; quien sale deja de aparecer.
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select set_config('prueba.g', crear_grupo('Meseta', '', 'pie', 'tranquilo', current_date + 21, 4)::text, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select solicitar_unirse(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select responder_solicitud(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c8', true);
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select proponer_quedada(null, current_setting('prueba.g')::bigint, 'Plaza Mayor', now() + interval '2 days');
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select lugar from quedadas_de(null, current_setting('prueba.g')::bigint)), 'Plaza Mayor',
  'Ana (miembro) ve la quedada del grupo');
select responder_quedada((select id from quedadas_de(null, current_setting('prueba.g')::bigint)), true);
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select cuantas from respuestas_sin_ver() where grupo_id = current_setting('prueba.g')::bigint), 1,
  'en un grupo, Carla ve que Ana ha contestado');
select marcar_respuestas_vistas(null, current_setting('prueba.g')::bigint);
select is((select count(*) from respuestas_sin_ver())::int, 0, 'y al abrir el grupo deja de ser novedad');
select ok(jsonb_array_length(exportar_mis_datos()->'quedadas_vistas') > 0, 'lo visto sale en «Descargar mis datos»');

-- Dora entra y contesta: Carla solo lo ve mientras pueda ver a Dora.
reset role;
update quedada_respuestas set creado_en = creado_en - interval '3 minutes';
update quedada_vistas set visto_en = visto_en - interval '2 minutes';
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000d8', 'dora@test.local', 'authenticated', 'authenticated');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d8', 'dora');
select solicitar_unirse(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select responder_solicitud(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000d8', true);
select pg_temp.como('00000000-0000-0000-0000-0000000000d8');
select responder_quedada((select id from quedadas_de(null, current_setting('prueba.g')::bigint)), true);
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select sum(cuantas) from respuestas_sin_ver())::int, 1, 'Carla ve que Dora ha contestado');
reset role;
update perfiles set oculto_por_moderacion = true where id = '00000000-0000-0000-0000-0000000000d8';
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'pero no si Dora está moderada');
reset role;
update perfiles set oculto_por_moderacion = false where id = '00000000-0000-0000-0000-0000000000d8';
insert into bloqueos (bloqueador_id, bloqueado_id) values
  ('00000000-0000-0000-0000-0000000000d8', '00000000-0000-0000-0000-0000000000c8');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'ni si Dora la ha bloqueado');
reset role;
delete from bloqueos where bloqueador_id = '00000000-0000-0000-0000-0000000000d8';
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select sum(cuantas) from respuestas_sin_ver())::int, 1, 'sin bloqueo, vuelve a contar');
select pg_temp.como('00000000-0000-0000-0000-0000000000d8');
select lives_ok($$ select salir_grupo(current_setting('prueba.g')::bigint) $$, 'Dora sale del grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'y su respuesta deja de contar');

-- Caducidad: 1 hora de margen y desaparece.
reset role;
update quedadas set cuando = now() - interval '50 minutes' where grupo_id = current_setting('prueba.g')::bigint;
select set_config('prueba.qg', (select id from quedadas where grupo_id = current_setting('prueba.g')::bigint)::text, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from quedadas_de(null, current_setting('prueba.g')::bigint))::int, 1, 'a los 50 minutos aún se ve');
select is((select count(*) from mis_quedadas())::int, 1, 'también en Hoy');
reset role;
update quedadas set cuando = now() - interval '61 minutes' where grupo_id = current_setting('prueba.g')::bigint;
update quedada_vistas set visto_en = visto_en - interval '10 minutes';
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from quedadas_de(null, current_setting('prueba.g')::bigint))::int, 0, 'pasada la hora, desaparece');
select is((select count(*) from mis_quedadas())::int, 0, 'y de Hoy');
select throws_ok(format('select responder_quedada(%s, false)', current_setting('prueba.qg')), '42501', null, 'ya no se puede contestar');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from respuestas_sin_ver())::int, 0, 'ni deja un icono sin quedada');
reset role;
update quedadas set cuando = now() + interval '2 days' where grupo_id = current_setting('prueba.g')::bigint;
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*) from quedadas_de(null, current_setting('prueba.g')::bigint))::int, 0,
  'Bea (no es miembro) no la ve');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select salir_grupo(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from quedadas_de(null, current_setting('prueba.g')::bigint))::int, 0,
  'si quien la propuso sale del grupo, su quedada deja de verse');

select * from finish();
rollback;
