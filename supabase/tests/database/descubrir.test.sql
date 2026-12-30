-- Tests de Descubrir v3, decisiones, conexiones y fotos (casos permitidos y prohibidos).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(40);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a2', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b2', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d2', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f2', 'fede@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.sin_sesion() returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, inicio date, idiomas text[], ritmo text, ruta text default 'frances')
returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, idiomas, ritmo, foto_path)
  values (uid, nombre, 30, current_date - interval '29 years', ruta, inicio, 20, idiomas, ritmo, uid::text || '/foto.jpg');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a2', 'ana', current_date + 30, '{es}', 'moderado');
-- Bea coincide unas dos semanas, habla español y mismo ritmo.
select pg_temp.alta('00000000-0000-0000-0000-0000000000b2', 'bea', current_date + 35, '{es,en}', 'moderado');
-- Carla coincide todo el viaje pero solo habla alemán.
select pg_temp.alta('00000000-0000-0000-0000-0000000000c2', 'carla', current_date + 30, '{de}', 'moderado');
-- Dani sale meses después.
select pg_temp.alta('00000000-0000-0000-0000-0000000000d2', 'dani', current_date + 200, '{es}', 'rapido');
-- Fede va por otra ruta.
select pg_temp.alta('00000000-0000-0000-0000-0000000000f2', 'fede', current_date + 30, '{es}', 'moderado', 'primitivo');

-- ---------------------------------------------------------------------------
-- Semanas, no días: no se puede deducir el día exacto de nadie
-- ---------------------------------------------------------------------------
reset role;
select is(
  semanas_coincidencia(date '2027-03-01', 6::smallint, date '2027-03-10', 20::smallint),
  semanas_coincidencia(date '2027-03-02', 5::smallint, date '2027-03-10', 20::smallint),
  'mover la salida propia dentro de la misma semana no cambia el resultado');
select is(
  semanas_coincidencia(date '2027-03-01', 20::smallint, date '2027-03-10', 20::smallint),
  semanas_coincidencia(date '2027-03-01', 20::smallint, date '2027-03-12', 20::smallint),
  'la salida ajena dentro de la misma semana da el mismo resultado');
select is(semanas_coincidencia(date '2027-03-01', 20::smallint, date '2027-09-01', 20::smallint), 0,
  'sin solaparse, cero semanas');

-- ---------------------------------------------------------------------------
-- Compatibilidad en el servidor
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');

select is((select count(*) from descubrir_perfiles())::int, 4, 'Ana ve a las tres personas de su ruta y también a Fede, de otra');
select is((select usuario from descubrir_perfiles() offset 3 limit 1), 'fede', 'quien va por otra ruta sale después');
select is((select usuario from descubrir_perfiles() limit 1), 'bea', 'primero quien coincide y habla un idioma común');
select ok((select semanas_coincidencia from descubrir_perfiles() where usuario = 'bea') >= 2,
  'cuenta las semanas que coinciden');
select is((select idiomas_comunes from descubrir_perfiles() where usuario = 'bea'), '{es}'::text[],
  'devuelve los idiomas en común');
select is((select usuario from descubrir_perfiles() offset 2 limit 1), 'carla',
  'sin idioma común se muestra al final');
select is((select semanas_coincidencia from descubrir_perfiles() where usuario = 'dani'), 0,
  'si las fechas no se solapan, cero');
select is((select edad_tramo from descubrir_perfiles() where usuario = 'bea'), '26-35',
  'a desconocidos solo el tramo de edad');
select ok((select puntuacion from descubrir_perfiles() where usuario = 'bea')
        > (select puntuacion from descubrir_perfiles() where usuario = 'dani'),
  'la puntuación refleja la compatibilidad');

-- ---------------------------------------------------------------------------
-- Decidir
-- ---------------------------------------------------------------------------
select is((select decidir('00000000-0000-0000-0000-0000000000f2', 'pasar')), false,
  'se puede decidir sobre alguien de otra ruta');
select throws_ok($$ select decidir('00000000-0000-0000-0000-0000000000b2', 'odio') $$,
  '23514', null, 'solo existen juntos y pasar');
select is((select decidir('00000000-0000-0000-0000-0000000000b2', 'juntos')), false,
  'Ana quiere caminar con Bea: aún no es mutuo');
select is((select count(*) from descubrir_perfiles() where usuario = 'bea')::int, 0,
  'quien ya has decidido no se repite');
select is((select decidir('00000000-0000-0000-0000-0000000000d2', 'pasar')), false, 'Ana pasa de Dani');
select throws_ok($$ insert into interacciones (de_id, a_id, tipo)
  values ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c2', 'juntos') $$,
  '42501', null, 'las interacciones solo se crean con decidir()');
select throws_ok($$ update interacciones set tipo = 'juntos' $$, '42501', null, 'ni se modifican directamente');
select throws_ok($$ select decidir('00000000-0000-0000-0000-0000000000a2', 'juntos') $$,
  '42501', null, 'nadie decide sobre sí mismo');
select is((select count(*) from mis_conexiones())::int, 0, 'sin respuesta, no hay conexión');

select pg_temp.como('00000000-0000-0000-0000-0000000000b2');

select is_empty($$ select 1 from interacciones where de_id <> '00000000-0000-0000-0000-0000000000b2' $$,
  'Bea no puede ver lo que otros han decidido sobre ella');
delete from interacciones where de_id = '00000000-0000-0000-0000-0000000000a2';
reset role;
-- (3: las dos de su ruta y el «pasar» a Fede, de otra ruta.)
select is((select count(*) from interacciones where de_id = '00000000-0000-0000-0000-0000000000a2')::int, 3,
  'Bea no puede borrar las decisiones de Ana');
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');

select is((select decidir('00000000-0000-0000-0000-0000000000a2', 'juntos')), true, 'Bea también quiere: conexión mutua');
select is((select usuario from mis_conexiones()), 'ana', 'Bea ve a Ana en sus conexiones');
select is((select fecha_inicio from mis_conexiones()), current_date + 30, 'entre conexiones sí se ve la fecha exacta');
select ok(pg_get_function_result('public.mis_conexiones()'::regprocedure) !~ '\metapa smallint',
  'a las conexiones no se les envía la etapa de salida (solo la de hoy, si la marcan)');

-- ---------------------------------------------------------------------------
-- Conexiones: ocultarse o ser moderado corta el acceso
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
update perfiles set visible = false where id = '00000000-0000-0000-0000-0000000000a2';
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select is((select count(*) from mis_conexiones())::int, 0, 'si Ana se oculta, Bea deja de ver su detalle');
select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select is((select count(*) from mis_conexiones())::int, 0, 'y oculta, Ana tampoco ve el de Bea');
update perfiles set visible = true where id = '00000000-0000-0000-0000-0000000000a2';

reset role;
update perfiles set oculto_por_moderacion = true where id = '00000000-0000-0000-0000-0000000000b2';
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select is((select count(*) from mis_conexiones())::int, 0, 'una persona moderada no ve el detalle de sus conexiones');
reset role;
update perfiles set oculto_por_moderacion = false where id = '00000000-0000-0000-0000-0000000000b2';

-- ---------------------------------------------------------------------------
-- Fotos
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000b2');
select is((select count(*) from fotos_visibles(array[
  '00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c2']::uuid[]))::int, 2,
  'fotos de su ruta y de sus conexiones, sí');
select is((select count(*) from fotos_visibles(array['00000000-0000-0000-0000-0000000000f2']::uuid[]))::int, 1,
  'y también las de otras rutas (Descubre las enseña todas)');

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

-- ---------------------------------------------------------------------------
-- Límite de cambios de viaje (contra el oráculo de fechas)
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000c2');
do $$
begin
  for i in 1..30 loop
    update public.perfiles set fecha_inicio = current_date + 30 + i
    where id = '00000000-0000-0000-0000-0000000000c2';
  end loop;
end $$;
select throws_ok($$ update perfiles set fecha_inicio = current_date + 90 where id = '00000000-0000-0000-0000-0000000000c2' $$,
  'P0001', null, 'como mucho 30 cambios de viaje al día');
select lives_ok($$ update perfiles set descripcion = 'Otra descripción' where id = '00000000-0000-0000-0000-0000000000c2' $$,
  'el resto del perfil se puede seguir editando');

-- ---------------------------------------------------------------------------
-- Sin sesión
-- ---------------------------------------------------------------------------
select pg_temp.sin_sesion();
select throws_ok($$ select * from descubrir_perfiles() $$, '42501', null, 'sin sesión no hay Descubre');
select throws_ok($$ select * from mis_conexiones() $$, '42501', null, 'ni conexiones');
select throws_ok($$ select * from fotos_visibles(array[]::uuid[]) $$, '42501', null, 'ni fotos');

select * from finish();
rollback;
