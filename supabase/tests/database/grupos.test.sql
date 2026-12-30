-- Tests de grupos: crear, descubrir, pedir plaza, responder, chat y retención.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(63);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a4', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b4', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c4', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d4', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e4', 'eva@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, ruta text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', ruta, current_date + 20, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a4', 'ana', 'frances');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b4', 'bea', 'frances');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c4', 'carla', 'frances');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d4', 'dani', 'norte');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e4', 'eva', 'frances');

-- ---------------------------------------------------------------------------
-- Crear
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select ok((select set_config('prueba.g',
  crear_grupo('  Meseta tranquila  ', 'Sin prisa', 'pie', 'tranquilo', current_date + 21, 3)::text, true))::bigint > 0,
  'Ana crea un grupo');
select throws_ok($$ select crear_grupo('', '', 'pie', 'tranquilo', null, 3) $$, '23514', null, 'sin nombre no hay grupo');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'tranquilo', null, 11) $$, '23514', null, 'ni con más de 10 plazas');
select throws_ok($$ select crear_grupo('X', '', 'avion', 'tranquilo', null, 3) $$, '23514', null, 'ni con un modo inventado');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'tranquilo', current_date - 1, 3) $$, '23514', null, 'ni con fecha pasada');
select throws_ok($$ select * from grupos $$, '42501', null, 'las tablas de grupos no se leen directamente');
select throws_ok($$ insert into grupo_miembros (grupo_id, usuario_id, estado)
  values (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000a4', 'miembro') $$,
  '42501', null, 'ni se escriben');
select is((select nombre from mis_grupos()), 'Meseta tranquila', 'el nombre se guarda limpio');
select is((select ruta_id from mis_grupos()), 'frances', 'el grupo hereda la ruta de quien lo crea');
select ok((select soy_creador and estado = 'miembro' and ocupadas = 1 from mis_grupos()), 'Ana organiza y ocupa una plaza');
select is((select etapa_inicio from mis_grupos()), null, 'sin salida si no la dice (versiones anteriores de la app)');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'tranquilo', null, 3, 'Norte 1;', 1) $$, '23514', null, 'ni con una ruta rara');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'tranquilo', null, 3, 'norte', 0) $$, '23514', null, 'ni con una salida imposible');
select lives_ok($$ select crear_grupo('Dos', '', 'pie', 'moderado', null, 2, 'norte', 4) $$, 'se puede organizar un segundo grupo, en otra ruta');
select is((select ruta_id || '|' || etapa_inicio from mis_grupos() where nombre = 'Dos'), 'norte|4', 'con su ruta y su salida');
select lives_ok($$ select crear_grupo('Tres', '', 'bici', 'rapido', null, 2) $$, 'y un tercero');
select throws_ok($$ select crear_grupo('Cuatro', '', 'pie', 'moderado', null, 2) $$, 'P0001', null, 'pero no 4 a la vez');

-- ---------------------------------------------------------------------------
-- Descubrir
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok(exists (select 1 from descubrir_grupos() where id = current_setting('prueba.g')::bigint),
  'Bea ve el grupo de su ruta');
select is((select semana_inicio from descubrir_grupos() where id = current_setting('prueba.g')::bigint),
  date_trunc('week', current_date + 21)::date, 'con la semana de salida, no el día');
select is((select etapa_inicio from descubrir_grupos() where nombre = 'Dos'), 4, 'y quien busca ve desde dónde sale un grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select ok(exists (select 1 from descubrir_grupos() where id = current_setting('prueba.g')::bigint),
  'Dani (otra ruta) también ve los grupos del Francés');
select is((select ruta_id from descubrir_grupos() where id = current_setting('prueba.g')::bigint), 'frances',
  'con su ruta, para saber de qué Camino es');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')),
  'Dani (otra ruta) puede pedir plaza');
select lives_ok(format('select salir_grupo(%s)', current_setting('prueba.g')),
  'y retirar la solicitud');

-- ---------------------------------------------------------------------------
-- Pedir plaza y responder
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), 'Bea pide plaza');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), 'pedirla dos veces no falla');
select is((select estado from mis_grupos()), 'pendiente', 'Bea la tiene pendiente');
select is((select miembros from mis_grupos()), '[]'::jsonb, 'y aún no ve quién está dentro');
select ok(not exists (select 1 from descubrir_grupos() where id = current_setting('prueba.g')::bigint),
  'el grupo deja de salirle en Descubrir');
select throws_ok(format('select responder_solicitud(%s, %L, true)', current_setting('prueba.g'), '00000000-0000-0000-0000-0000000000b4'),
  '42501', null, 'Bea no puede aceptarse a sí misma');

select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), 'Carla también pide plaza');
select is((select count(*) from solicitudes_grupo(current_setting('prueba.g')::bigint))::int, 0,
  'Carla no ve las solicitudes de un grupo que no organiza');

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is((select count(*) from solicitudes_grupo(current_setting('prueba.g')::bigint))::int, 2, 'Ana ve dos solicitudes');
select is((select edad_tramo from solicitudes_grupo(current_setting('prueba.g')::bigint) where usuario = 'bea'), '26-35',
  'con tramo de edad, no la edad exacta');
select is((select solicitudes from mis_grupos() where id = current_setting('prueba.g')::bigint), 2, 'y el aviso en Mis grupos');
select lives_ok(format('select responder_solicitud(%s, %L, true)', current_setting('prueba.g'), '00000000-0000-0000-0000-0000000000b4'),
  'Ana acepta a Bea');
select lives_ok(format('select responder_solicitud(%s, %L, false)', current_setting('prueba.g'), '00000000-0000-0000-0000-0000000000c4'),
  'y rechaza a Carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select throws_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), '42501', null,
  'Carla no puede volver a pedir plaza');
select is((select count(*) from mis_grupos())::int, 0, 'y el grupo no aparece en sus grupos');

select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select is((select estado from mis_grupos()), 'miembro', 'Bea ya es miembro');
select is((select fecha_inicio from mis_grupos()), current_date + 21, 'y ve la fecha exacta');
select is((select jsonb_array_length(miembros) from mis_grupos()), 2, 'y quién está dentro');

-- ---------------------------------------------------------------------------
-- Bloqueos
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000e4');
insert into bloqueos (bloqueador_id, bloqueado_id)
values ('00000000-0000-0000-0000-0000000000e4', '00000000-0000-0000-0000-0000000000b4');
select ok(not exists (select 1 from descubrir_grupos() where id = current_setting('prueba.g')::bigint),
  'Eva, que ha bloqueado a Bea, no ve el grupo de Bea');
select throws_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), '42501', null,
  'ni puede entrar en él');

-- ---------------------------------------------------------------------------
-- Chat
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok((select set_config('prueba.m',
  enviar_mensaje_grupo(current_setting('prueba.g')::bigint, '¡Hola grupo!')::text, true))::bigint > 0,
  'Bea escribe en el grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is((select sin_leer from mis_grupos() where id = current_setting('prueba.g')::bigint), 1, 'Ana tiene un mensaje nuevo');
select is((select autor || ': ' || texto from conversacion_grupo(current_setting('prueba.g')::bigint)), 'bea: ¡Hola grupo!',
  'y lo lee con el nombre de quien escribe');
select lives_ok(format('select marcar_leidos_grupo(%s, %s)', current_setting('prueba.g'), current_setting('prueba.m')),
  'lo marca como leído');
select is((select sin_leer from mis_grupos() where id = current_setting('prueba.g')::bigint), 0, 'y deja de contar');
select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select throws_ok(format('select * from conversacion_grupo(%s)', current_setting('prueba.g')), '42501', null,
  'quien no es miembro no lee el chat');
select throws_ok(format('select enviar_mensaje_grupo(%s, %L)', current_setting('prueba.g'), 'hola'), '42501', null,
  'ni escribe en él');

-- Denunciar
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select lives_ok(format('select denunciar_mensaje_grupo(%s, %L)', current_setting('prueba.m'), 'spam'),
  'un miembro puede denunciar un mensaje del grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select throws_ok(format('select denunciar_mensaje_grupo(%s, %L)', current_setting('prueba.m'), 'spam'), '42501', null,
  'nadie denuncia su propio mensaje');

-- ---------------------------------------------------------------------------
-- Bloqueo dentro del grupo: ni se ven los mensajes ni se leen vía denuncias
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
insert into bloqueos (bloqueador_id, bloqueado_id)
values ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-0000000000b4');
select is((select count(*) from conversacion_grupo(current_setting('prueba.g')::bigint))::int, 0,
  'Ana, que ha bloqueado a Bea, ya no ve sus mensajes en el grupo');
select throws_ok(format('select denunciar_mensaje_grupo(%s, %L)', current_setting('prueba.m'), 'otro'), '42501', null,
  'ni puede usar una denuncia para leerlos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select is((select ocupadas from mis_grupos()), 1,
  'Bea no deduce por el contador que Ana la ha bloqueado');

-- Moderación: quien está oculto no escribe ni lee
reset role;
update perfiles set oculto_por_moderacion = true where id = '00000000-0000-0000-0000-0000000000b4';
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select throws_ok(format('select enviar_mensaje_grupo(%s, %L)', current_setting('prueba.g'), 'hola'), '42501', null,
  'una persona moderada no escribe en el grupo');
select is((select miembros from mis_grupos()), '[]'::jsonb, 'ni ve quién está dentro');
reset role;
update perfiles set oculto_por_moderacion = false where id = '00000000-0000-0000-0000-0000000000b4';

-- ---------------------------------------------------------------------------
-- Salir: si se va quien organiza, organiza el siguiente
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select lives_ok(format('select salir_grupo(%s)', current_setting('prueba.g')), 'Ana sale de su grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok((select soy_creador from mis_grupos() where id = current_setting('prueba.g')::bigint), 'y ahora organiza Bea');

-- Borrar la cuenta sin nadie más en el grupo lo cierra
select pg_temp.como('00000000-0000-0000-0000-0000000000d4');
select set_config('prueba.g2', crear_grupo('Norte', '', 'pie', 'moderado', null, 3)::text, true);
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000d4';
select ok(not exists (select 1 from grupos where id = current_setting('prueba.g2')::bigint),
  'al borrar la cuenta, un grupo sin más miembros se cierra');

-- ---------------------------------------------------------------------------
-- Retención y sin sesión
-- ---------------------------------------------------------------------------
reset role;
update grupos set fecha_inicio = current_date - 160 where id = current_setting('prueba.g')::bigint;
select ok(purgar_grupos_antiguos() >= 1, 'los grupos se borran cuatro meses después de terminar el viaje');

select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select crear_grupo('X', '', 'pie', 'tranquilo', null, 3) $$, '42501', null, 'sin sesión no se crea nada');

select * from finish();
rollback;
