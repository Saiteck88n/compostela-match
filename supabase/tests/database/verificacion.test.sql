-- Perfil verificado: selfie con gesto, revisión por moderación, nadie más lo ve.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(20);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a8', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b8', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c8', 'mod@test.local', 'authenticated', 'authenticated');
insert into moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000c8');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a8', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b8', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c8', 'mod');

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select throws_ok($$ select empezar_verificacion() $$, 'P0001', null, 'sin foto de perfil no se puede verificar');
reset role;
update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a8/perfil.jpg' where id = '00000000-0000-0000-0000-0000000000a8';
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select ok(empezar_verificacion() in ('pulgar', 'mano', 'victoria', 'oreja', 'tres'), 'el servidor elige el gesto');
select ok((mi_verificacion() ->> 'gesto') is not null, 'y Ana lo ve en su estado');
select throws_ok($$ update perfiles set verificado = true where id = '00000000-0000-0000-0000-0000000000a8' $$,
  '42501', null, 'nadie se marca verificado a sí mismo');
select throws_ok($$ select * from verificaciones $$, '42501', null, 'la tabla no se lee directamente');
select throws_ok($$ select enviar_verificacion('00000000-0000-0000-0000-0000000000a8/selfie.jpg') $$, 'P0001', null,
  'sin selfie subido no se envía');
select throws_ok($$ insert into storage.objects (bucket_id, name)
  values ('verificaciones', '00000000-0000-0000-0000-0000000000b8/selfie.jpg') $$, '42501', null,
  'no se sube a la carpeta de otra persona');
select lives_ok($$ insert into storage.objects (bucket_id, name)
  values ('verificaciones', '00000000-0000-0000-0000-0000000000a8/selfie.jpg') $$, 'Ana sube su selfie');
select lives_ok($$ select enviar_verificacion('00000000-0000-0000-0000-0000000000a8/selfie.jpg') $$, 'y lo envía');
select is(mi_verificacion() ->> 'estado', 'pendiente', 'queda en revisión');
select throws_ok($$ select empezar_verificacion() $$, 'P0001', null, 'una sola solicitud abierta');
select throws_ok($$ select * from verificaciones_pendientes() $$, '42501', null, 'Ana no ve la cola de moderación');

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*)::int from storage.objects where bucket_id = 'verificaciones'), 0, 'Bea no ve el selfie de Ana');
select throws_ok($$ select resolver_verificacion(1, true) $$, '42501', null, 'ni puede aprobar');

select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*)::int from storage.objects where bucket_id = 'verificaciones'), 1, 'moderación ve el selfie');
select is((select usuario from verificaciones_pendientes()), 'ana', 'y la solicitud en su cola');
select is(resolver_verificacion((select id from verificaciones_pendientes()), true),
  '00000000-0000-0000-0000-0000000000a8/selfie.jpg', 'aprueba y recibe la ruta para borrar el selfie');

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*)::int from verificados(array['00000000-0000-0000-0000-0000000000a8'::uuid])), 1,
  'Bea ve que Ana está verificada');

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select ok(exportar_mis_datos() -> 'verificaciones' @> '[{"estado": "aprobada"}]'::jsonb, 'sale en la exportación de datos');
reset role;
update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a8/otra.jpg' where id = '00000000-0000-0000-0000-0000000000a8';
select ok(not (select verificado from perfiles where id = '00000000-0000-0000-0000-0000000000a8'),
  'al cambiar de foto se pierde la marca');

select * from finish();
rollback;
