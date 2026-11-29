-- Tests de los bots de prueba: siempre marcados, nadie se marca solo, y
-- responden para poder enseñar conexiones, chat y grupos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a6', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b6', 'bot@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- El bot lo crea la administración (sin rol de la app).
insert into perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, es_bot)
values ('00000000-0000-0000-0000-0000000000b6', 'Bot Ultreia', 30, current_date - interval '30 years',
        'frances', current_date + 10, 20, true);
insert into consentimientos (usuario_id, tipo, version, aceptado)
values ('00000000-0000-0000-0000-0000000000b6', 'terminos', '1', true);
insert into grupos (creador_id, nombre, modo, ritmo, ruta_id, fecha_inicio, dias, plazas)
values ('00000000-0000-0000-0000-0000000000b6', 'Grupo de bots', 'pie', 'moderado', 'frances', current_date + 10, 20, 4);
insert into grupo_miembros (grupo_id, usuario_id, estado)
select id, '00000000-0000-0000-0000-0000000000b6', 'miembro' from grupos where nombre = 'Grupo de bots';
select ok((select es_bot from perfiles where id = '00000000-0000-0000-0000-0000000000b6'),
  'la administración puede crear un bot');
select set_config('prueba.g', (select id from grupos where nombre = 'Grupo de bots')::text, false);

-- Ana intenta marcarse como bot al crear su perfil: no cuela.
select pg_temp.como('00000000-0000-0000-0000-0000000000a6');
select throws_ok($$
  insert into perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, es_bot)
  values ('00000000-0000-0000-0000-0000000000a6', 'ana', 30, current_date - interval '30 years',
          'frances', current_date + 10, 20, true)
$$, '42501', null, 'Ana no puede crear su perfil marcado como bot');
select lives_ok($$
  insert into perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values ('00000000-0000-0000-0000-0000000000a6', 'ana', 30, current_date - interval '30 years',
          'frances', current_date + 10, 20)
$$, 'Ana crea su perfil normal');
insert into consentimientos (usuario_id, tipo, version, aceptado)
values ('00000000-0000-0000-0000-0000000000a6', 'terminos', '1', true);
select ok(not (select es_bot from perfiles where id = '00000000-0000-0000-0000-0000000000a6'),
  'pero no puede marcarse como bot');
select throws_ok($$
  update perfiles set es_bot = true where id = '00000000-0000-0000-0000-0000000000a6'
$$, '42501', null, 'ni cambiarlo después');

-- Descubrir enseña la marca.
select is((select es_bot from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000b6'), true,
  'Descubre dice que es un bot');

-- «Caminar juntos» con el bot: conexión al momento y saludo.
select is(decidir('00000000-0000-0000-0000-0000000000b6', 'juntos'), true, 'el bot conecta al momento');
select is((select es_bot from mis_conexiones() where id = '00000000-0000-0000-0000-0000000000b6'), true,
  'y en conexiones también se ve que es un bot');
select is((select count(*) from conversacion('00000000-0000-0000-0000-0000000000b6'))::int, 1, 'el bot saluda');

-- Mensaje al bot: contesta (una vez por turno).
select lives_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b6', 'Hola') $$, 'Ana le escribe');
select is((select count(*) from conversacion('00000000-0000-0000-0000-0000000000b6'))::int, 3,
  'el bot contesta');
select lives_ok($$ select enviar_mensaje('00000000-0000-0000-0000-0000000000b6', 'Otra vez') $$, 'Ana insiste');
select is((select count(*) from conversacion('00000000-0000-0000-0000-0000000000b6'))::int, 4,
  'y el bot no repite la respuesta');
-- Grupo del bot: acepta la solicitud si hay plazas.
select solicitar_unirse(current_setting('prueba.g')::bigint);
select is((select estado from mis_grupos() where nombre = 'Grupo de bots'), 'miembro',
  'el grupo del bot acepta la solicitud');

select * from finish();
rollback;
