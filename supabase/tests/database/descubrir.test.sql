-- Tests de Descubrir v3, decisiones y conexiones.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a2', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d2', 'dani@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, inicio date, idiomas text[], ritmo text)
returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, idiomas, ritmo,
                               foto_path)
  values (uid, nombre, 30, current_date - interval '29 years', 'frances', inicio, 20, idiomas, ritmo,
          uid::text || '/foto.jpg');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

-- Ana sale dentro de 30 días, 20 días de viaje, habla español, ritmo moderado.
select pg_temp.alta('00000000-0000-0000-0000-0000000000a2', 'ana', current_date + 30, '{es}', 'moderado');
-- Bea coincide 15 días, habla español y mismo ritmo: muy compatible.
select pg_temp.alta('00000000-0000-0000-0000-0000000000b2', 'bea', current_date + 35, '{es,en}', 'moderado');
-- Carla coincide 20 días pero solo habla alemán.
select pg_temp.alta('00000000-0000-0000-0000-0000000000c2', 'carla', current_date + 30, '{de}', 'moderado');
-- Dani sale meses después: no coinciden.
select pg_temp.alta('00000000-0000-0000-0000-0000000000d2', 'dani', current_date + 200, '{es}', 'rapido');

-- ---------------------------------------------------------------------------
-- Compatibilidad en el servidor
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');

select is((select count(*) from descubrir_perfiles())::int, 3, 'Ana ve a las tres personas de su ruta');

select is((select usuario from descubrir_perfiles() limit 1), 'bea',
  'la primera es quien más coincide y habla un idioma común');

select is((select dias_coincidencia from descubrir_perfiles() where usuario = 'bea'), 15,
  'calcula los días que coinciden en el Camino');

select is((select idiomas_comunes from descubrir_perfiles() where usuario = 'bea'), '{es}'::text[],
  'devuelve los idiomas en común');

select is((select usuario from descubrir_perfiles() offset 2 limit 1), 'carla',
  'sin idioma común se muestra al final aunque coincida más días');

select is((select dias_coincidencia from descubrir_perfiles() where usuario = 'dani'), 0,
  'si las fechas no se solapan, cero días');

select is((select edad_tramo from descubrir_perfiles() where usuario = 'bea'), '26-35',
  'a desconocidos solo se les muestra el tramo de edad');

select ok((select puntuacion from descubrir_perfiles() where usuario = 'bea')
        > (select puntuacion from descubrir_perfiles() where usuario = 'dani'),
  'la puntuación refleja la compatibilidad');

-- ---------------------------------------------------------------------------
-- Decidir y conectar
-- ---------------------------------------------------------------------------
select is((select decidir('00000000-0000-0000-0000-0000000000b2', 'juntos')), false,
  'Ana quiere caminar con Bea: aún no es mutuo');

select is((select count(*) from descubrir_perfiles() where usuario = 'bea')::int, 0,
  'quien ya has decidido no se repite en Descubrir');

select is((select decidir('00000000-0000-0000-0000-0000000000d2', 'pasar')), false, 'Ana pasa de Dani');

select is((select count(*) from descubrir_perfiles())::int, 1, 'a Ana solo le queda Carla por ver');

select throws_ok($$ insert into interacciones (de_id, a_id, tipo)
  values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c2', 'juntos') $$,
  '42501', null, 'las interacciones solo se crean con decidir() (que comprueba bloqueos)');

select throws_ok($$ select decidir('00000000-0000-0000-0000-0000000000a2', 'juntos') $$,
  '42501', null, 'nadie decide sobre sí mismo');

select is((select count(*) from mis_conexiones())::int, 0, 'sin respuesta, no hay conexión');

select pg_temp.como('00000000-0000-0000-0000-0000000000b2');

select is_empty($$ select 1 from interacciones where de_id <> '00000000-0000-0000-0000-0000000000b2' $$,
  'Bea no puede ver lo que otros han decidido sobre ella');

select is((select decidir('00000000-0000-0000-0000-0000000000a2', 'juntos')), true,
  'Bea también quiere: ahora hay conexión mutua');

select is((select usuario from mis_conexiones()), 'ana', 'Bea ve a Ana en sus conexiones');

select is((select fecha_inicio from mis_conexiones()), current_date + 30,
  'entre conexiones sí se ve la fecha exacta de salida');

-- ---------------------------------------------------------------------------
-- Fotos
-- ---------------------------------------------------------------------------
select is((select count(*) from fotos_visibles(array[
  '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c2']::uuid[]))::int, 2,
  'Bea puede pedir las fotos de perfiles que puede ver');

-- ---------------------------------------------------------------------------
-- Un bloqueo lo deshace todo
-- ---------------------------------------------------------------------------
insert into bloqueos (bloqueador_id, bloqueado_id)
values ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000a2');

select is((select count(*) from mis_conexiones())::int, 0, 'al bloquear desaparece la conexión');

select is((select count(*) from fotos_visibles(array['00000000-0000-0000-0000-0000000000a2']::uuid[]))::int, 0,
  'y ya no se puede pedir su foto');

select throws_ok($$ select decidir('00000000-0000-0000-0000-0000000000a2', 'juntos') $$,
  '42501', null, 'ni volver a decidir sobre ella');

select pg_temp.como('00000000-0000-0000-0000-0000000000a2');

select is((select count(*) from mis_conexiones())::int, 0, 'tampoco Ana ve ya la conexión');

select * from finish();
rollback;
