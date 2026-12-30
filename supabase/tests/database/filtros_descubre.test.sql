-- Filtros de Descubre: género (solo quien lo elige), edad por tramos, modo, ritmo e idioma.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a8', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b8', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c8', 'carlos@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d8', 'dora@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, gen text, anos int, m text, r text, idi text[], sale boolean)
returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, genero, ruta_id, fecha_inicio, dias, modo, ritmo, idiomas, en_filtro_genero)
  values (uid, nombre, anos, (current_date - make_interval(years => anos))::date, gen, 'frances', current_date + 20, 20, m, r, idi, sale);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

create or replace function pg_temp.nombres(variadic x text[]) returns text language sql as $$
  select coalesce(string_agg(n, ',' order by n), '') from unnest(x) n;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a8', 'ana', 'mujer', 30, 'pie', 'moderado', '{es}', null);
select pg_temp.alta('00000000-0000-0000-0000-0000000000b8', 'bea', 'mujer', 22, 'pie', 'tranquilo', '{es,en}', true);
select pg_temp.alta('00000000-0000-0000-0000-0000000000c8', 'carlos', 'hombre', 40, 'bici', 'rapido', '{de}', true);
select pg_temp.alta('00000000-0000-0000-0000-0000000000d8', 'dora', 'mujer', 70, 'pie', 'moderado', '{es}', false);

-- Carlos mira.
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles()), 'ana,bea,dora',
  'sin filtros salen todas');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_limite => 30)), 'ana,bea,dora',
  'la llamada de las apps ya instaladas sigue funcionando');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_genero => 'mujer')), 'bea',
  'al filtrar por mujer solo sale quien lo ha elegido: ni quien dijo que no ni quien no ha contestado');
select is((select count(*) from descubrir_perfiles(p_genero => 'hombre'))::int, 0,
  'quien no está en el filtro tampoco sale en el del otro género');
select is((select count(*) from descubrir_perfiles(p_genero => 'sin-decir'))::int, 0,
  'no se puede averiguar quién prefiere no decirlo');
select is((select count(*) from descubrir_perfiles(p_genero => 'no-binario'))::int, 0, 'ni quién es no binario');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_edades => '{18-25,66+}')), 'bea,dora',
  'edad por tramos');
select is((select count(*) from descubrir_perfiles(p_edades => '{30}'))::int, 0, 'no se puede preguntar por una edad exacta');
select is((select count(*) from descubrir_perfiles(p_edades => '{}', p_idiomas => '{}'))::int, 3, 'las listas vacías no filtran');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_ritmo => 'tranquilo')), 'bea', 'ritmo');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_ritmos => '{tranquilo}')), 'bea', 'varios ritmos: con uno');
select is((select count(*) from descubrir_perfiles(p_ritmos => '{tranquilo,moderado,rapido}'))::int, 3, 'varios ritmos: con todos no quita a nadie');
select is((select count(*) from descubrir_perfiles(p_ritmos => '{}'))::int, 3, 'varios ritmos: la lista vacía no filtra');
select is((select count(*) from descubrir_perfiles(p_modo => 'bici'))::int, 0, 'en bici no hay nadie más');
select is((select pg_temp.nombres(variadic array_agg(usuario)) from descubrir_perfiles(p_idiomas => '{en,fr}')), 'bea', 'idioma');
select is((select count(*) from descubrir_perfiles(p_genero => 'mujer', p_edades => '{36-45}'))::int, 0, 'los filtros se suman');

-- «Solo mujeres» manda por encima del filtro.
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
update perfiles set solo_mujeres = true where id = '00000000-0000-0000-0000-0000000000b8';
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*) from descubrir_perfiles(p_genero => 'mujer'))::int, 0,
  'un hombre no encuentra con el filtro a quien tiene «solo mujeres»');

-- Cambiar de género obliga a elegir otra vez y a esperar 30 días.
update perfiles set genero = 'mujer', en_filtro_genero = true where id = '00000000-0000-0000-0000-0000000000c8';
select is((select en_filtro_genero from perfiles where id = '00000000-0000-0000-0000-0000000000c8'), null,
  'al cambiar de género se olvida la elección');
update perfiles set en_filtro_genero = true where id = '00000000-0000-0000-0000-0000000000c8';
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from descubrir_perfiles(p_genero => 'mujer') where usuario = 'carlos')::int, 0,
  'recién cambiado no sale al filtrar por mujer');

-- Permisos.
reset role;
select ok(not has_function_privilege('anon', 'public.descubrir_perfiles(int, text, text[], text, text, text[], text[], boolean, text)', 'execute'),
  'sin sesión no hay Descubre');
select ok(to_regprocedure('public.descubrir_perfiles(int)') is null, 'no queda la versión anterior');
select ok(to_regprocedure('public.descubrir_perfiles(int, text, text[], text, text, text[])') is null, 'ni la de un solo ritmo');

select * from finish();
rollback;
