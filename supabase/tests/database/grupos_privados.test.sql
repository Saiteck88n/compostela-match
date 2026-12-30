-- Grupos privados: fuera de Descubre y sin solicitudes; solo con invitación o enlace.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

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
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', current_date + 20, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c9', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select set_config('prueba.pub', crear_grupo('Abierto', '', 'pie', 'moderado', current_date + 21, 4)::text, true);
select set_config('prueba.pri', crear_grupo('Amigas', '', 'pie', 'moderado', current_date + 21, 4, 'frances', 1, true)::text, true);
select is((select privado from mis_grupos() where nombre = 'Abierto'), false, 'sin decir nada, el grupo es público');
select is((select privado from mis_grupos() where nombre = 'Amigas'), true, 'quien organiza ve que es privado');
select set_config('prueba.codigo', crear_invitacion_grupo(current_setting('prueba.pri')::bigint), true);

select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select is((select count(*) from descubrir_grupos() where nombre = 'Abierto')::int, 1, 'el público sale en Descubre');
select is((select count(*) from descubrir_grupos() where nombre = 'Amigas')::int, 0, 'el privado no');
select throws_ok($$ select solicitar_unirse(current_setting('prueba.pri')::bigint) $$, '42501', 'Ese grupo ya no está disponible',
  'ni se puede pedir plaza conociendo su número: responde como si no existiera');
select throws_ok($$ select editar_grupo(current_setting('prueba.pri')::bigint, 'Amigas', '', 4, false) $$, '42501', null,
  'otra persona no puede hacerlo público');
select descartar_grupo(current_setting('prueba.pri')::bigint);
select is(jsonb_array_length(exportar_mis_datos() -> 'grupos_descartados'), 0,
  'descartarlo por su número no revela que existe ni cómo se llama');
select is((select nombre from grupo_por_invitacion(current_setting('prueba.codigo'))), 'Amigas', 'con el enlace sí se ve');
select lives_ok($$ select unirse_con_invitacion(current_setting('prueba.codigo')) $$, 'y se entra');
select is((select privado from mis_grupos() where nombre = 'Amigas'), true, 'quien entra ve que es privado');

-- Cambiar de público a privado con una solicitud pendiente.
select lives_ok($$ select solicitar_unirse(current_setting('prueba.pub')::bigint) $$, 'Bea pide plaza en el público');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select descartar_grupo(current_setting('prueba.pub')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select editar_grupo(current_setting('prueba.pub')::bigint, 'Abierto', '', 4, true);
select is((select count(*) from solicitudes_grupo(current_setting('prueba.pub')::bigint))::int, 1,
  'al hacerlo privado, lo ya pedido sigue esperando respuesta');
select editar_grupo(current_setting('prueba.pub')::bigint, 'Abierto dos', '', 4);
select is((select privado from mis_grupos() where nombre = 'Abierto dos'), true,
  'editar desde una app sin esta opción no lo vuelve público');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select is((select count(*) from descubrir_grupos())::int, 0, 'Carla ya no encuentra ninguno');

select is(exportar_mis_datos() #> '{grupos_descartados,0,grupo}', 'null'::jsonb,
  'y quien lo descartó cuando era público no ve su nombre nuevo');

reset role;
select ok(not has_function_privilege('anon', 'public.crear_grupo(text, text, text, text, date, int, text, int, boolean, date)', 'execute'),
  'sin sesión no se crean grupos');
select ok(not has_function_privilege('anon', 'public.editar_grupo(bigint, text, text, int, boolean, date, date)', 'execute'), 'ni se editan');

select * from finish();
rollback;
