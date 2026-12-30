-- Presentación al pedir plaza: la ve quien organiza y se borra al responder.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(13);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a6', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b6', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c6', 'carla@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a6', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b6', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c6', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select set_config('prueba.g', crear_grupo('Meseta', '', 'pie', 'tranquilo', current_date + 21, 4)::text, true);

select pg_temp.como('00000000-0000-0000-0000-0000000000b6');
select lives_ok(format($$ select solicitar_unirse(%s, '  Hola, salgo de León y voy despacio  ', true) $$, current_setting('prueba.g')),
  'Bea pide plaza con una presentación');
select throws_ok(format($$ select solicitar_unirse(%s, repeat('x', 281)) $$, current_setting('prueba.g')),
  'P0001', null, 'ni con una presentación de más de 280 caracteres (aunque ya esté pendiente)');

select pg_temp.como('00000000-0000-0000-0000-0000000000c6');
select lives_ok(format('select solicitar_unirse(%s)', current_setting('prueba.g')), 'Carla pide plaza sin presentación');

select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select is((select presentacion from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000b6'),
  'Hola, salgo de León y voy despacio', 'Ana (organiza) ve la presentación, sin espacios de más');
select is((select presentacion from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000c6'), '', 'la de Carla va vacía');

select is((select ruta_id || '|' || etapa || '|' || alojamiento || '|' || verificado from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000b6'),
  (select ruta_id || '|' || etapa || '|' || alojamiento || '|false' from perfiles where id = '00000000-0000-0000-0000-0000000000a6'),
  'y su ruta, salida y alojamiento (los de por defecto, como Ana), sin verificar');
select ok((select extract(isodow from semana_inicio) = 1 and extract(day from en_yagora_desde) = 1
           from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000b6'), 'solo la semana de salida y el mes de alta');
select is((select count(*)::int from solicitudes_grupo(current_setting('prueba.g')::bigint) x, jsonb_object_keys(to_jsonb(x)) k
           where k in ('edad', 'fecha_nacimiento', 'fecha_inicio', 'origen', 'genero', 'motivo')), 0,
  'nunca la edad ni la fecha exactas, el origen, el género ni el motivo');
select ok((select num_nulls(ruta_id, etapa, semana_inicio, paradas, alojamiento, sociabilidad, madrugar, verificado, en_yagora_desde) = 9
           from solicitudes_grupo(current_setting('prueba.g')::bigint)
           where usuario_id = '00000000-0000-0000-0000-0000000000c6'), 'de Carla, que no vio el aviso, no sale ningún dato nuevo');
select ok(not has_function_privilege('anon', 'public.solicitudes_grupo(bigint)', 'execute')
      and not has_function_privilege('anon', 'public.solicitar_unirse(bigint, text, boolean)', 'execute')
      and not has_function_privilege('anon', 'public.crear_grupo(text, text, text, text, date, int, text, int, boolean, date)', 'execute')
      and not has_function_privilege('anon', 'public.descubrir_grupos(int, boolean, text, date, date)', 'execute')
      and not has_function_privilege('anon', 'public.mis_grupos()', 'execute')
      and not has_function_privilege('anon', 'public.mis_invitaciones_grupo()', 'execute')
      and not has_function_privilege('anon', 'public.grupo_por_invitacion(text)', 'execute'), 'sin sesión no se puede llamar a nada de esto');
select pg_temp.como('00000000-0000-0000-0000-0000000000c6');
select is((select count(*)::int from solicitudes_grupo(current_setting('prueba.g')::bigint)), 0, 'quien no organiza no ve ninguna solicitud');
select pg_temp.como('00000000-0000-0000-0000-0000000000a6');

select lives_ok(format($$ select responder_solicitud(%s, '00000000-0000-0000-0000-0000000000b6', true) $$,
  current_setting('prueba.g')), 'Ana acepta a Bea');
reset role;
select is((select presentacion from grupo_miembros
           where grupo_id = current_setting('prueba.g')::bigint and usuario_id = '00000000-0000-0000-0000-0000000000b6'),
  '', 'al responder, la presentación se borra');

select * from finish();
rollback;
