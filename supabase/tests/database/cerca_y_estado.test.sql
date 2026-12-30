-- Descubre: gente cerca (recíproco y sin decir dónde), en camino o planificando,
-- y quién deja de salir por haber terminado o no abrir la app.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c7', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d7', 'dora@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, sale date) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances', sale, 40);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;
create or replace function pg_temp.nombres(variadic x text[]) returns text language sql as $$
  select coalesce(string_agg(n, ',' order by n), '') from unnest(x) n;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a7', 'ana', public.hoy() - 14);
select pg_temp.alta('00000000-0000-0000-0000-0000000000b7', 'bea', public.hoy() - 14);
select pg_temp.alta('00000000-0000-0000-0000-0000000000c7', 'carla', public.hoy() + 30);
select pg_temp.alta('00000000-0000-0000-0000-0000000000d7', 'dora', null);

-- Cerca ----------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select throws_ok($$ update perfiles set cerca_tramo = 3 where id = '00000000-0000-0000-0000-0000000000a7' $$, '42501', null, 'el tramo no se escribe a mano');
select marcar_cerca('frances', 10);
select is((select count(*) from descubrir_perfiles(p_cerca => true))::int, 0, 'si la otra persona no lo activa, no sale');
select is((select count(*) from descubrir_perfiles())::int, 3, 'sin el filtro salen todas');
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select is((select count(*) from descubrir_perfiles(p_cerca => true))::int, 0, 'quien no lo activa no puede buscar cerca');
select marcar_cerca('frances', 11);
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_cerca => true)), 'ana', 'con las dos, a un tramo: se encuentran');
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select marcar_cerca('frances', 12);
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_cerca => true)), 'bea', 'a dos tramos, no');
select marcar_cerca('norte', 11);
select is((select count(*) from descubrir_perfiles(p_cerca => true))::int, 0, 'en otra ruta, tampoco');
select throws_ok($$ select marcar_cerca('norte', 900) $$, '23514', null, 'un tramo imposible no vale');
select lives_ok($$ select marcar_cerca('norte', 11) $$, 'seguir en el mismo tramo no gasta');
select marcar_cerca('norte', 12);
select marcar_cerca('norte', 13);
select throws_ok($$ select marcar_cerca('norte', 14) $$, 'P0001', null, 'como mucho 4 tramos al día');
select marcar_cerca(null, null);
select is((select cerca_tramo from perfiles where id = '00000000-0000-0000-0000-0000000000c7'), null, 'al quitarlo se borra');
select throws_ok($$ select marcar_cerca('norte', 14) $$, 'P0001', null, 'y quitarlo no reinicia el límite');
-- Un bloqueo manda.
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
insert into bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000b7', '00000000-0000-0000-0000-0000000000a7');
select is((select count(*) from descubrir_perfiles(p_cerca => true))::int, 0, 'a quien se bloquea no se le encuentra cerca');
delete from bloqueos where bloqueador_id = '00000000-0000-0000-0000-0000000000b7';
-- Caduca.
reset role;
update public.perfiles set cerca_en = now() - interval '7 hours' where id = '00000000-0000-0000-0000-0000000000a7';
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select is((select count(*) from descubrir_perfiles(p_cerca => true))::int, 0, 'a las 6 horas deja de contar');
reset role;
select is(public.purgar_cerca(), 1, 'y se borra');
select is((select cerca_tramo from public.perfiles where id = '00000000-0000-0000-0000-0000000000a7'), null, 'sin dejar el tramo');

-- En camino o planificando ------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_estado => 'en-camino')), 'ana,bea', 'en camino');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_estado => 'planificando')), 'carla', 'planificando');
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_estado => 'planificando')), 'dora', 'sin fecha también es planificar');

-- Quien ya no está ----------------------------------------------------------------
reset role;
update public.perfiles set ultima_actividad = public.hoy() - 8 where id in ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-0000000000c7');
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles()), 'bea,carla', 'de viaje y 8 días sin abrir la app: no sale; quien planifica, sí');
reset role;
update public.perfiles set ultima_actividad = public.hoy() - 61 where id = '00000000-0000-0000-0000-0000000000c7';
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles()), 'bea', 'a los 61 días tampoco quien planifica');
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select marcar_actividad();
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles()), 'bea,carla', 'al volver a abrirla, reaparece');

-- Permisos.
reset role;
select ok(not has_function_privilege('anon', 'public.marcar_cerca(text, int)', 'execute'), 'sin sesión no se marca');
select ok(not has_function_privilege('authenticated', 'public.purgar_cerca()', 'execute'), 'la purga no se llama desde la app');

select * from finish();
rollback;
