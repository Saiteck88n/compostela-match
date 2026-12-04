-- Invitar al grupo con un enlace: solo quien organiza, caduca, se anula y
-- respeta plazas, bloqueos y expulsiones.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(17);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a7', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b7', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c7', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d7', 'dani@test.local', 'authenticated', 'authenticated');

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
select pg_temp.alta('00000000-0000-0000-0000-0000000000d7', 'dani');

select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select set_config('prueba.g', crear_grupo('Familia', '', 'pie', 'tranquilo', current_date + 21, 3)::text, true);
select ok(char_length(set_config('prueba.c', crear_invitacion_grupo(current_setting('prueba.g')::bigint), true)) >= 60,
  'Ana crea un enlace con un código largo');
select ok(invitacion_grupo_activa(current_setting('prueba.g')::bigint) > now() + interval '6 days', 'caduca en 7 días');
select throws_ok($$ select * from grupo_invitaciones $$, '42501', null, 'la tabla no se lee directamente');

select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select throws_ok($$ select crear_invitacion_grupo(current_setting('prueba.g')::bigint) $$, '42501', null,
  'solo quien organiza puede crear el enlace');
select is(invitacion_grupo_activa(current_setting('prueba.g')::bigint), null, 'ni ver si hay uno');
select is((select nombre from grupo_por_invitacion(current_setting('prueba.c'))), 'Familia', 'Bea ve a qué grupo la invitan');
select is((select count(*)::int from grupo_por_invitacion('inventado')), 0, 'un código inventado no da nada');
select throws_ok($$ select unirse_con_invitacion('inventado') $$, '42501', null, 'ni deja entrar');
select is(unirse_con_invitacion(current_setting('prueba.c')), current_setting('prueba.g')::bigint, 'Bea entra con el enlace');
select ok((select estado = 'miembro' from mis_grupos() where id = current_setting('prueba.g')::bigint), 'y ya es miembro, sin esperar');

-- Quien te sacó no te deja volver con el enlace.
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select quitar_miembro(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b7');
select pg_temp.como('00000000-0000-0000-0000-0000000000b7');
select throws_ok($$ select unirse_con_invitacion(current_setting('prueba.c')) $$, '42501', null,
  'si te sacaron, el enlace no te vale');

-- Bloqueo con alguien de dentro.
select pg_temp.como('00000000-0000-0000-0000-0000000000c7');
insert into bloqueos (bloqueador_id, bloqueado_id) values
  ('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000a7');
select throws_ok($$ select unirse_con_invitacion(current_setting('prueba.c')) $$, '42501', null,
  'con un bloqueo con quien está dentro, tampoco');
select is((select count(*)::int from grupo_por_invitacion(current_setting('prueba.c'))), 0, 'ni ve el grupo');

-- Renovar anula el anterior; anular lo quita.
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select set_config('prueba.c2', crear_invitacion_grupo(current_setting('prueba.g')::bigint), true);
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is((select count(*)::int from grupo_por_invitacion(current_setting('prueba.c'))), 0, 'el enlace viejo deja de valer');
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select anular_invitacion_grupo(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select throws_ok($$ select unirse_con_invitacion(current_setting('prueba.c2')) $$, '42501', null, 'y el anulado tampoco');

-- Si quien organiza se va, su enlace deja de valer.
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select set_config('prueba.c3', crear_invitacion_grupo(current_setting('prueba.g')::bigint), true);
select pg_temp.como('00000000-0000-0000-0000-0000000000d7');
select is(unirse_con_invitacion(current_setting('prueba.c3')), current_setting('prueba.g')::bigint, 'Dani entra con el enlace');
select pg_temp.como('00000000-0000-0000-0000-0000000000a7');
select salir_grupo(current_setting('prueba.g')::bigint);
select throws_ok($$ select unirse_con_invitacion(current_setting('prueba.c3')) $$, '42501', null,
  'al cambiar de organizador, el enlace del anterior ya no vale');

select * from finish();
rollback;
