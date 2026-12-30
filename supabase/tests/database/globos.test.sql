-- «Quieren caminar contigo»: qué se sabe antes de abrir, a quién se enseña y cuándo no.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(31);

create or replace function pg_temp.u(l text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000009' || l)::uuid $$;
insert into auth.users (id, email, aud, role)
select pg_temp.u(l), l || '@globos.local', 'authenticated', 'authenticated' from unnest(array['a1','b1','c1','d1']) l;

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, idiomas, ritmo, foto_path)
  values (uid, nombre, 30, current_date - interval '29 years', 'frances', current_date + 30, 20, '{es}', 'moderado', uid::text || '/foto.jpg');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;
select pg_temp.alta(pg_temp.u('a1'), 'globoana');
select pg_temp.alta(pg_temp.u('b1'), 'globobea');
select pg_temp.alta(pg_temp.u('c1'), 'globocarla');
select pg_temp.alta(pg_temp.u('d1'), 'globodani');

select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 0, 'sin elecciones no hay globos');
select is_empty($$ select * from abrir_globo() $$, 'ni nada que abrir');

-- Bea elige a Ana; Carla, después.
select pg_temp.como(pg_temp.u('b1'));
select is(decidir(pg_temp.u('a1'), 'juntos', true), false, 'Bea elige a Ana');
select pg_temp.como(pg_temp.u('c1'));
select is(decidir(pg_temp.u('a1'), 'juntos', true), false, 'Carla también');
reset role;
update interacciones set creado_en = now() - interval '1 hour' where de_id = pg_temp.u('b1');

select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 2, 'Ana sabe cuántos hay');
select is_empty($$ select * from interacciones where de_id <> auth.uid() $$, 'pero no puede leer de quién son');
select throws_ok($$ select * from globos_de(auth.uid()) $$, '42501', null, 'ni por la función interna');
select is((select usuario from abrir_globo()), 'globobea', 'abre el que más lleva esperando');
select is((select usuario from abrir_globo()), 'globobea', 'y sale el mismo hasta que responde');
select is((select pasada from abrir_globo()), false, 'aún no la había pasado');

-- Pasada en Descubre sin saberlo: el globo sigue, y lo dice.
select decidir(pg_temp.u('b1'), 'pasar');
select is((select pasada from abrir_globo()), true, 'si la pasó sin saberlo, se le avisa');
select responder_globo(pg_temp.u('b1'), 'pasar');
select is((select usuario from abrir_globo()), 'globocarla', 'decir que no en el globo lo quita');
select is(globos_pendientes(), 1, 'y deja de contar');

select pg_temp.como(pg_temp.u('b1'));
select is_empty($$ select * from interacciones where a_id = auth.uid() $$, 'Bea no sabe que le han dicho que no');
select is(globos_pendientes(), 0, 'ni le sale ningún globo');
select decidir(pg_temp.u('a1'), 'juntos', true);
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 1, 'insistir no hace que vuelva a salir');

-- Conectar desde el globo y deshacer.
select is(responder_globo(pg_temp.u('c1'), 'juntos'), true, 'aceptar un globo conecta');
select is(globos_pendientes(), 0, 'y el globo desaparece');
select decidir(pg_temp.u('c1'), 'pasar');
select is(globos_pendientes(), 0, 'deshacer una conexión no crea un globo');

-- Elecciones de antes del cambio, bloqueos y bajas de visibilidad.
select pg_temp.como(pg_temp.u('d1'));
select decidir(pg_temp.u('a1'), 'juntos', true);
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 1, 'Dani también quiere caminar con Ana');
reset role;
update interacciones set se_ensena = false where de_id = pg_temp.u('d1');
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 0, 'lo elegido antes del aviso no se enseña');
reset role;
update interacciones set se_ensena = true where de_id = pg_temp.u('d1');
select pg_temp.como(pg_temp.u('d1'));
insert into bloqueos (bloqueador_id, bloqueado_id) values (pg_temp.u('d1'), pg_temp.u('a1'));
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 0, 'con un bloqueo no hay globo');

-- Una app antigua no avisa: su elección no se enseña.
reset role;
delete from bloqueos where bloqueador_id = pg_temp.u('d1');
delete from interacciones where pg_temp.u('d1') in (de_id, a_id);
select pg_temp.como(pg_temp.u('d1'));
select is(decidir(pg_temp.u('a1'), 'juntos'), false, 'elegir desde una app antigua funciona');
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 0, 'pero no se enseña, porque no se avisó');

-- Ignorar una solicitud de chat es definitivo, aunque luego insista.
select pg_temp.como(pg_temp.u('d1'));
select set_config('prueba.gl', crear_grupo('Grupo de Dani', '', 'pie', 'moderado', current_date + 30, 4)::text, true);
reset role;
insert into grupo_miembros (grupo_id, usuario_id, estado) values (current_setting('prueba.gl')::bigint, pg_temp.u('a1'), 'miembro');
update interacciones set origen_grupo = current_setting('prueba.gl')::bigint, creado_en = now() where de_id = pg_temp.u('d1');
select pg_temp.como(pg_temp.u('a1'));
select is(responder_solicitud_chat(pg_temp.u('d1'), false), false, 'Ana ignora la solicitud de chat de Dani');
select pg_temp.como(pg_temp.u('d1'));
select decidir(pg_temp.u('a1'), 'juntos', true);
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 0, 'y no vuelve como globo');

-- Deshacer una conexión mientras la otra persona está oculta.
reset role;
delete from interacciones where de_id = pg_temp.u('a1') and a_id = pg_temp.u('c1');
insert into interacciones (de_id, a_id, tipo) values (pg_temp.u('a1'), pg_temp.u('c1'), 'juntos');
update perfiles set visible = false where id = pg_temp.u('c1');
select pg_temp.como(pg_temp.u('a1'));
select lives_ok($$ select decidir(pg_temp.u('c1'), 'pasar') $$, 'se puede deshacer aunque la otra persona esté oculta');
reset role;
update perfiles set visible = true where id = pg_temp.u('c1');
select pg_temp.como(pg_temp.u('a1'));
select is(globos_pendientes(), 0, 'y al volver a verse no sale como globo');

-- Cuando se cobre: sin el Pase se ve cuántos hay, pero no se abren.
reset role;
create or replace function public.premium_en_beta() returns boolean language sql stable set search_path = '' as $$ select false $$;
select pg_temp.como(pg_temp.u('a1'));
select throws_ok($$ select * from abrir_globo() $$, 'P0001', null, 'sin el Pase no se abre');

select throws_ok($$ select responder_globo(pg_temp.u('b1'), 'pasar') $$, 'P0001', null, 'ni se responde, para que no se averigüe probando');

reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok($$ select globos_pendientes() $$, '42501', null, 'sin sesión, nada');

select * from finish();
rollback;
