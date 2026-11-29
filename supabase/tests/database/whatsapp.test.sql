-- Enlace de WhatsApp de los grupos (solo lo pone quien organiza y solo lo ven
-- los miembros) y recuento de la ruta (solo números, sin bots).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c7', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d7', 'bot@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a7', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b7', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c7', 'carla');
reset role;
-- Un bot en la misma ruta: no debe contar.
insert into perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, es_bot)
values ('00000000-0000-0000-0000-0000000000d7', 'Bot Test', 30, current_date - interval '30 years', 'frances', current_date + 20, 20, true);
insert into consentimientos (usuario_id, tipo, version, aceptado) values ('00000000-0000-0000-0000-0000000000d7', 'terminos', '1', true);

-- Recuento
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is((select en_ruta from recuento_ruta()), 2, 'Ana ve a 2 personas en su ruta (sin contar el bot)');
select is((select coinciden from recuento_ruta()), 2, 'y las dos coinciden en fechas');
-- Si Bea bloquea a Ana, el recuento de Ana no cambia (no delata el bloqueo).
reset role;
insert into bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000b7', '00000000-0000-0000-0000-0000000000a7');
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select is((select en_ruta from recuento_ruta()), 2, 'un bloqueo no cambia el recuento');
reset role;
delete from bloqueos where bloqueador_id = '00000000-0000-0000-0000-0000000000b7';
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');

-- Ana crea un grupo; Bea entra; Carla solo pide plaza.
select set_config('prueba.g', crear_grupo('Grupo WA', '', 'pie', 'moderado', null, 4)::text, false);
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select solicitar_unirse(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select solicitar_unirse(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select responder_solicitud(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b7', true);

select throws_ok(format($$ select poner_enlace_grupo(%s, 'https://ejemplo.com/abc') $$, current_setting('prueba.g')),
  '23514', null, 'solo enlaces de invitación de WhatsApp');
select lives_ok(format($$ select poner_enlace_grupo(%s, 'https://chat.whatsapp.com/AbCdEf123456') $$, current_setting('prueba.g')),
  'quien organiza pone el enlace');
select is((select enlace_whatsapp from mis_grupos() where id = current_setting('prueba.g')::bigint),
  'https://chat.whatsapp.com/AbCdEf123456', 'quien organiza lo ve');

select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select is((select enlace_whatsapp from mis_grupos() where id = current_setting('prueba.g')::bigint),
  'https://chat.whatsapp.com/AbCdEf123456', 'un miembro lo ve');
select throws_ok(format($$ select poner_enlace_grupo(%s, null) $$, current_setting('prueba.g')),
  '42501', null, 'un miembro no puede cambiarlo');

select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
select is((select enlace_whatsapp from mis_grupos() where id = current_setting('prueba.g')::bigint),
  null, 'quien solo ha pedido plaza no lo ve');
select ok(not exists (select 1 from information_schema.columns
  where table_name = 'descubrir_grupos' and column_name = 'enlace_whatsapp'), 'descubrir_grupos no tiene el enlace');

select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select lives_ok(format($$ select poner_enlace_grupo(%s, '  ') $$, current_setting('prueba.g')),
  'dejarlo en blanco lo quita');
select is((select enlace_whatsapp from mis_grupos() where id = current_setting('prueba.g')::bigint),
  null, 'y ya no aparece');

-- Si quien organiza se va, su enlace deja de repartirse.
select lives_ok(format($$ select poner_enlace_grupo(%s, 'https://chat.whatsapp.com/AbCdEf123456') $$, current_setting('prueba.g')),
  'Ana vuelve a poner el enlace');
select salir_grupo(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select is((select enlace_whatsapp from mis_grupos() where id = current_setting('prueba.g')::bigint),
  null, 'tras irse quien organiza, el enlace se borra');

select * from finish();
rollback;
