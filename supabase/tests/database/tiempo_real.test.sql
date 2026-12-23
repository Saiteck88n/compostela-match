-- Tests de los «toques» en tiempo real: a quién llegan, que no cuentan nada y
-- que nadie puede escuchar ni escribir en el canal de otra persona.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(26);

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
-- Toques recibidos por una persona desde la última limpieza.
create or replace function pg_temp.toques(uid uuid, que text) returns bigint language sql as $$
  select count(*) from realtime.messages m
  where m.topic = 'usuario:' || uid::text and m.event = 'toque' and m.private and m.payload ->> 'que' = que;
$$;
create or replace function pg_temp.limpiar() returns void language sql as $$
  reset role;
  delete from realtime.messages;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana_tr');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea_tr');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c9', 'carla_tr');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select decidir('00000000-0000-0000-0000-0000000000b9', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select decidir('00000000-0000-0000-0000-0000000000a9', 'juntos');

-- Mensaje privado ------------------------------------------------------------
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select enviar_mensaje('00000000-0000-0000-0000-0000000000b9', 'Texto muy secreto');
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000b9', 'chat'), 1::bigint, 'quien recibe el mensaje recibe un toque');
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000a9', 'chat'), 0::bigint, 'quien escribe no');
select is((select count(*) from realtime.messages), 1::bigint, 'nadie más recibe nada');
select is((select string_agg(k, ',' order by k) from realtime.messages m, jsonb_object_keys(m.payload) k where k <> 'id'), 'que', 'el toque solo dice qué mirar');
select is((select count(*) from realtime.messages m where m.payload::text ~ 'secreto|0000000000a9|ana_tr'), 0::bigint, 'ni el texto ni quién escribe van en el toque');

-- Leído: solo si los dos lo confirman ------------------------------------------
update public.perfiles set confirmar_lectura = true where id in ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9');
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select marcar_leidos('00000000-0000-0000-0000-0000000000a9', 9223372036854775807);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000a9', 'chat'), 1::bigint, 'el leído avisa a quien escribió');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select marcar_leidos('00000000-0000-0000-0000-0000000000a9', 9223372036854775807);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000a9', 'chat'), 1::bigint, 'volver a marcar lo ya leído no repite el toque');
update public.perfiles set confirmar_lectura = false where id = '00000000-0000-0000-0000-0000000000b9';
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select enviar_mensaje('00000000-0000-0000-0000-0000000000b9', 'Otro');
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select marcar_leidos('00000000-0000-0000-0000-0000000000a9', 9223372036854775807);
reset role;
select is((select count(*) from realtime.messages), 0::bigint, 'sin confirmación de lectura de los dos, leer no avisa a nadie');

-- Quién escucha y quién escribe --------------------------------------------------
insert into realtime.messages (topic, extension, event, payload, private)
values ('usuario:00000000-0000-0000-0000-0000000000b9', 'broadcast', 'toque', '{"que":"chat"}', true);
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select set_config('realtime.topic', 'usuario:00000000-0000-0000-0000-0000000000b9', true);
select isnt((select count(*) from realtime.messages), 0::bigint, 'cada persona puede escuchar su canal');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select set_config('realtime.topic', 'usuario:00000000-0000-0000-0000-0000000000b9', true);
select is((select count(*) from realtime.messages), 0::bigint, 'nadie escucha el canal de otra persona');
select throws_ok(
  $$ insert into realtime.messages (topic, extension, event, payload, private)
     values ('usuario:00000000-0000-0000-0000-0000000000b9', 'broadcast', 'toque', '{"que":"chat"}', true) $$,
  '42501', null, 'ni puede mandarle toques');
select set_config('realtime.topic', 'usuario:00000000-0000-0000-0000-0000000000a9', true);
select throws_ok(
  $$ insert into realtime.messages (topic, extension, event, payload, private)
     values ('usuario:00000000-0000-0000-0000-0000000000a9', 'broadcast', 'toque', '{"que":"chat"}', true) $$,
  '42501', null, 'ni siquiera en su propio canal');
select throws_ok($$ select public.dar_toque('00000000-0000-0000-0000-0000000000b9', 'chat') $$, '42501', null, 'dar_toque es interna');
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select set_config('realtime.topic', 'usuario:00000000-0000-0000-0000-0000000000b9', true);
select is((select count(*) from realtime.messages), 0::bigint, 'sin sesión no se escucha nada');
reset role;

-- Grupos ------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select set_config('prueba.g', crear_grupo('Grupo toques', '', 'pie', 'tranquilo', current_date + 20, 5)::text, true);
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select solicitar_unirse(current_setting('prueba.g')::bigint);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000a9', 'grupo'), 1::bigint, 'pedir plaza avisa a quien organiza');
select is((select count(*) from realtime.messages), 1::bigint, 'y a nadie más');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select responder_solicitud(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b9', true);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000b9', 'grupo'), 1::bigint, 'que te acepten te avisa');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select solicitar_unirse(current_setting('prueba.g')::bigint);
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select responder_solicitud(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c9', false);
reset role;
select is((select count(*) from realtime.messages), 0::bigint, 'un rechazo no se avisa');
update public.grupo_miembros set estado = 'miembro' where usuario_id = '00000000-0000-0000-0000-0000000000c9' and grupo_id = current_setting('prueba.g')::bigint;
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select enviar_mensaje_grupo(current_setting('prueba.g')::bigint, 'Hola a todas');
reset role;
select is((select count(*) from realtime.messages), 2::bigint, 'un mensaje de grupo avisa al resto de miembros');
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000a9', 'grupo'), 0::bigint, 'pero no a quien lo escribe');

-- Quedadas ------------------------------------------------------------------------
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select set_config('prueba.q', proponer_quedada('00000000-0000-0000-0000-0000000000b9', null, 'Albergue', now() + interval '2 days')::text, true);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000b9', 'quedada'), 1::bigint, 'proponer una quedada avisa a la otra persona una sola vez');
select is((select count(*) from realtime.messages), 1::bigint, 'y a nadie más');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select responder_quedada(current_setting('prueba.q')::bigint, true);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000a9', 'quedada'), 1::bigint, 'contestar avisa a quien la propuso');
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select cancelar_quedada(current_setting('prueba.q')::bigint);
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000b9', 'quedada'), 1::bigint, 'cancelarla también avisa');

-- Bloqueos --------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
insert into public.bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000c9', '00000000-0000-0000-0000-0000000000a9');
reset role;
insert into public.grupo_miembros (grupo_id, usuario_id, estado)
values (current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c9', 'miembro')
on conflict (grupo_id, usuario_id) do update set estado = 'miembro';
select pg_temp.limpiar();
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select enviar_mensaje_grupo(current_setting('prueba.g')::bigint, 'Otra vez');
reset role;
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000c9', 'grupo'), 0::bigint, 'con un bloqueo de por medio no llega el toque');
select is(pg_temp.toques('00000000-0000-0000-0000-0000000000b9', 'grupo'), 1::bigint, 'al resto sí');

select * from finish();
rollback;
