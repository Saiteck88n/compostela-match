-- Último mensaje por conversación: solo de conexiones con las que se puede hablar.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(4);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a5', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b5', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c5', 'carla@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a5', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b5', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c5', 'carla');

-- Ana y Bea conectan; Carla no.
select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select decidir('00000000-0000-0000-0000-0000000000b5', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select decidir('00000000-0000-0000-0000-0000000000a5', 'juntos');

select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select enviar_mensaje('00000000-0000-0000-0000-0000000000b5', 'Hola Bea');
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select enviar_mensaje('00000000-0000-0000-0000-0000000000a5', '¡Hola Ana! ¿Salimos juntas?');

select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select results_eq($$ select con, mio, texto from ultimos_mensajes() $$,
  $$ values ('00000000-0000-0000-0000-0000000000b5'::uuid, false, '¡Hola Ana! ¿Salimos juntas?') $$,
  'Ana ve el último mensaje de su conversación con Bea');

select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select mio from ultimos_mensajes()), true, 'para Bea, el último es suyo');

select pg_temp.como('00000000-0000-0000-0000-0000000000c5');
select is((select count(*) from ultimos_mensajes())::int, 0, 'Carla no ve nada');

-- Si Ana bloquea a Bea, la conversación desaparece de la lista.
select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
insert into bloqueos (bloqueador_id, bloqueado_id) values
  ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000b5');
select is((select count(*) from ultimos_mensajes())::int, 0, 'tras bloquear, ya no sale');

select * from finish();
rollback;
