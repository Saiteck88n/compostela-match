-- Fechas, caducidad y filtros de los grupos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(35);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a4', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b4', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c4', 'carla@test.local', 'authenticated', 'authenticated');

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
-- Mueve el fin del viaje a hoy + n (dura 10 días). Antes, «reset role».
create or replace function pg_temp.termina(n int) returns void language sql as $$
  update public.grupos set fecha_inicio = current_date + n - 9, dias = 10 where id = current_setting('prueba.g')::bigint;
$$;
select pg_temp.alta('00000000-0000-0000-0000-0000000000a4', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b4', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c4', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'moderado', current_date + 20, 4, 'frances', 1, false, current_date + 19) $$,
  '23514', null, 'el fin no puede ir antes del inicio');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'moderado', current_date + 20, 4, 'frances', 1, false, current_date + 110) $$,
  '23514', null, 'ni durar más de 90 días');
select throws_ok($$ select crear_grupo('X', '', 'pie', 'moderado', null, 4, 'frances', 1, false, current_date + 30) $$,
  '23514', null, 'ni haber fin sin inicio');
select set_config('prueba.g', crear_grupo('Meseta', '', 'pie', 'moderado', current_date + 20, 4, 'frances', 1, false, current_date + 29)::text, true);
select is((select fecha_fin from mis_grupos()), current_date + 29, 'se guarda el fin previsto');
select is((select caduca from mis_grupos()), (current_date + 29 + interval '1 month')::date, 'y caduca un mes después');

-- Cambiar las fechas
select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4);
select is((select fecha_fin from mis_grupos()), current_date + 29, 'editar sin fechas no las toca');
select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4, null, current_date + 25, current_date + 40);
select is((select (fecha_inicio, fecha_fin)::text from mis_grupos()), (current_date + 25, current_date + 40)::text, 'quien organiza cambia las fechas');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4, null, current_date - 9, current_date - 1) $$,
  'P0001', null, 'no a un viaje ya terminado');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4, null, current_date + 5, current_date + 100) $$,
  'P0001', null, 'ni a uno de más de 90 días');

-- Filtro por fechas
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select is((select count(*) from descubrir_grupos())::int, 1, 'el grupo sale en Descubre');
select is((select count(*) from descubrir_grupos(50, false, null, current_date + 25, current_date + 25))::int, 1, 'y con sus fechas');
select is((select count(*) from descubrir_grupos(50, false, null, current_date + 40))::int, 0, 'no si sale antes');
select is((select count(*) from descubrir_grupos(50, false, null, null, current_date + 10))::int, 0, 'ni si sale después');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Mío', '', 4, null, current_date + 5, current_date + 9) $$,
  '42501', null, 'nadie más cambia las fechas');
select solicitar_unirse(current_setting('prueba.g')::bigint);
select ok((select fecha_fin is null and caduca is null from mis_grupos()), 'con la solicitud pendiente no se ven fin ni caducidad');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select responder_solicitud(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b4', true);
select enviar_mensaje_grupo(current_setting('prueba.g')::bigint, 'hola');

select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select solicitar_unirse(current_setting('prueba.g')::bigint);

-- Terminado hace 10 días: se sigue hablando
reset role;
select pg_temp.termina(-10);
select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select ok((select not activo and not vigente from mis_grupos()), 'quien espera respuesta no sabe si hay mensajes ni cuándo caduca');
select salir_grupo(current_setting('prueba.g')::bigint);
select throws_ok($$ select solicitar_unirse(current_setting('prueba.g')::bigint) $$, '42501', null, 'no se pide plaza en un viaje terminado');
reset role;
insert into grupo_miembros (grupo_id, usuario_id, estado) values (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c4', 'pendiente');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is((select count(*) from solicitudes_grupo(current_setting('prueba.g')::bigint))::int, 1, 'quien organiza aún puede decidir');
select crear_grupo('Otro ' || n, '', 'pie', 'moderado', current_date + 20, 4) from generate_series(1, 3) n;
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4, null, current_date, current_date + 9) $$,
  'P0001', 'Ya organizas 3 grupos. Cierra alguno antes de crear otro.', 'reabrir un viaje cuenta para el límite de 3');
select salir_grupo(id) from mis_grupos() where nombre like 'Otro%';
select lives_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4, null, current_date, current_date + 9) $$, 'con sitio, se puede alargar');
reset role;
select pg_temp.termina(-10);
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok((select vigente and activo from mis_grupos()), 'terminado con mensajes recientes: activo');
select lives_ok($$ select enviar_mensaje_grupo(current_setting('prueba.g')::bigint, 'qué tal') $$, 'y se puede escribir');
reset role;
update grupo_mensajes set creado_en = now() - interval '40 days' where grupo_id = current_setting('prueba.g')::bigint;
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok((select vigente and not activo from mis_grupos()), 'un mes sin mensajes: inactivo');

-- Caducado: solo lectura
reset role;
select pg_temp.termina(-40);
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok((select not vigente and not activo from mis_grupos()), 'más de un mes después: caducado');
select throws_ok($$ select enviar_mensaje_grupo(current_setting('prueba.g')::bigint, 'x') $$, '42501', null, 'ya no se escribe');
select is((select count(*) from conversacion_grupo(current_setting('prueba.g')::bigint))::int, 2, 'pero se puede leer');
select lives_ok($$ select denunciar_mensaje_grupo((select max(id) from conversacion_grupo(current_setting('prueba.g')::bigint) where not mio), 'spam') $$,
  'y denunciar un mensaje');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Meseta', '', 4, null, current_date, current_date + 9) $$,
  '42501', null, 'un grupo caducado no se reabre');
select is((select count(*) from solicitudes_grupo(current_setting('prueba.g')::bigint))::int, 0, 'ni se ven ya las fichas de quien pidió plaza');
select is((select solicitudes from mis_grupos()), 0, 'ni se cuentan');
reset role;
select is(purgar_grupos_antiguos(), 0, 'aún no se borra');
select is((select count(*) from grupo_miembros where grupo_id = current_setting('prueba.g')::bigint and estado = 'pendiente')::int, 0, 'pero sí las solicitudes sin responder');
reset role;
select pg_temp.termina(-130);
select is(purgar_grupos_antiguos(), 1, 'a los tres meses de caducar, sí');
select ok(not has_function_privilege('anon', 'public.mis_grupos()', 'execute'), 'sin sesión no se ven grupos');
select ok(not has_function_privilege('authenticated', 'public.puede_leer_grupo(bigint, uuid)', 'execute'), 'ni se consulta quién lee cada grupo');

select * from finish();
rollback;
