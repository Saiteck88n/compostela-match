-- Grupos de salida: uno por ruta, semana y modo; abiertos; nadie echa a nadie.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(20);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ana9@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'bea9@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c9', 'carla9@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d9', 'dani9@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e9', 'eva9@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, salida date, modo text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, modo)
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', salida, 30, modo);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

-- Ana, Bea y Dani salen la misma semana a pie; Carla esa semana en bici; Eva sin fecha.
select set_config('prueba.lunes', (date_trunc('week', current_date + 60))::date::text, true);
select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana_nueve', current_setting('prueba.lunes')::date + 1, 'pie');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea_nueve', current_setting('prueba.lunes')::date + 4, 'pie');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c9', 'carla_nueve', current_setting('prueba.lunes')::date + 2, 'bici');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d9', 'dani_nueve', current_setting('prueba.lunes')::date + 3, 'pie');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e9', 'eva_nueve', null, 'pie');

select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select is((select grupo_id from mi_salida()), null::bigint, 'antes de nadie, no hay grupo de su semana');
select set_config('prueba.g', unirme_a_salida()::text, true);
select ok((select salida and plazas = 40 and fecha_inicio = current_setting('prueba.lunes')::date
           from grupos where id = current_setting('prueba.g')::bigint),
  'Ana crea el grupo de salida de su semana (abierto, 40 plazas, empieza el lunes)');
select is(unirme_a_salida(), current_setting('prueba.g')::bigint, 'volver a unirse no crea otro');

select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select is((select personas from mi_salida()), 1, 'Bea ve que hay 1 persona en el grupo de su semana');
select is((select soy_miembro from mi_salida()), false, 'y que aún no está dentro');
select is(unirme_a_salida(), current_setting('prueba.g')::bigint, 'Bea entra en el mismo grupo (misma semana, otro día)');
select is((select estado from grupo_miembros where grupo_id = current_setting('prueba.g')::bigint
           and usuario_id = '00000000-0000-0000-0000-0000000000b9'), 'miembro', 'sin esperar aprobación');

select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select isnt(unirme_a_salida(), current_setting('prueba.g')::bigint, 'Carla, en bici, va a otro grupo');

select pg_temp.como('00000000-0000-0000-0000-0000000000e9');
select throws_ok('select unirme_a_salida()', 'P0001', null, 'sin fecha de salida no hay grupo de salida');
select is((select count(*)::int from mi_salida()), 0, 'y mi_salida no devuelve nada');

-- Dani entra desde Descubre (pedir plaza): en un grupo de salida es directo.
select pg_temp.como('00000000-0000-0000-0000-0000000000d9');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), 'Dani pide plaza desde Descubre');
select is((select estado from grupo_miembros where grupo_id = current_setting('prueba.g')::bigint
           and usuario_id = '00000000-0000-0000-0000-0000000000d9'), 'miembro', 'y entra directamente');
select is((select salida from mis_grupos() where id = current_setting('prueba.g')::bigint), true,
  'mis_grupos dice que es un grupo de salida');

-- Nadie organiza: Ana (que lo creó) no puede echar a Bea.
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select throws_ok(format($$ select quitar_miembro(%s, '00000000-0000-0000-0000-0000000000b9') $$, current_setting('prueba.g')),
  '42501', null, 'en un grupo de salida no se echa a nadie');

-- Opiniones: llegan al equipo, nadie las lee por la API, máximo 5 al día.
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select lives_ok($$ select enviar_opinion('  Me encanta el grupo de mi semana  ') $$, 'Bea envía su opinión');
select throws_ok($$ select * from opiniones $$, '42501', null, 'nadie lee las opiniones por la API');
select is(exportar_mis_datos() -> 'opiniones' -> 0 ->> 'texto', 'Me encanta el grupo de mi semana',
  'su opinión sale en la exportación de sus datos, sin espacios de más');
select throws_ok($$ do $do$ begin for i in 1..5 loop perform public.enviar_opinion('otra'); end loop; end $do$ $$,
  'P0001', 'Has enviado muchas opiniones hoy. Vuelve mañana.', 'la sexta del día no se puede');

-- Si Ana borra su cuenta, el grupo sigue y pasa a Bea (la siguiente en entrar).
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000a9';
select ok(exists (select 1 from grupos where id = current_setting('prueba.g')::bigint), 'el grupo no se borra con su creadora');
select is((select creador_id from grupos where id = current_setting('prueba.g')::bigint),
  '00000000-0000-0000-0000-0000000000b9'::uuid, 'pasa a quien lleva más tiempo dentro');

select * from finish();
rollback;
