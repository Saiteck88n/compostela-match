-- Perfil verificado: selfie con gesto, revisión por moderación, nadie más lo ve.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(30);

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
insert into storage.objects (bucket_id, name, owner_id) values
  ('fotos', '00000000-0000-0000-0000-0000000000a8/perfil.jpg', '00000000-0000-0000-0000-0000000000a8'),
  ('fotos', '00000000-0000-0000-0000-0000000000c8/perfil.jpg', '00000000-0000-0000-0000-0000000000c8');
update perfiles set foto_path = id::text || '/perfil.jpg'
where id in ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-0000000000c8');

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
update storage.objects set metadata = '{"cambiado": true}' where bucket_id = 'fotos';
reset role;
select ok((select metadata is distinct from '{"cambiado": true}'::jsonb from storage.objects
           where name = '00000000-0000-0000-0000-0000000000a8/perfil.jpg'),
  'las fotos de perfil no se sobrescriben');
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select ok(empezar_verificacion() in ('pulgar', 'mano', 'victoria', 'oreja', 'tres'), 'el servidor elige el gesto');
select ok((mi_verificacion() ->> 'gesto') is not null, 'y Ana lo ve en su estado');
select throws_ok($$ update perfiles set verificado = true where id = '00000000-0000-0000-0000-0000000000a8' $$,
  '42501', null, 'nadie se marca verificado a sí mismo');
select throws_ok($$ update perfiles set verificado_foto = gen_random_uuid() where id = '00000000-0000-0000-0000-0000000000a8' $$,
  '42501', null, 'ni elige qué foto cuenta como verificada');
select throws_ok($$ select * from verificaciones $$, '42501', null, 'la tabla no se lee directamente');
select throws_ok($$ select enviar_verificacion('00000000-0000-0000-0000-0000000000a8/selfie.jpg') $$, 'P0001', null,
  'sin selfie subido no se envía');
select throws_ok($$ insert into storage.objects (bucket_id, name)
  values ('verificaciones', '00000000-0000-0000-0000-0000000000b8/selfie.jpg') $$, '42501', null,
  'no se sube a la carpeta de otra persona');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id, created_at)
  values ('verificaciones', '00000000-0000-0000-0000-0000000000a8/viejo.jpg', '00000000-0000-0000-0000-0000000000a8',
          now() - interval '1 hour') $$, 'Ana sube un selfie viejo');
select throws_ok($$ select enviar_verificacion('00000000-0000-0000-0000-0000000000a8/viejo.jpg') $$, 'P0001', null,
  'no vale un selfie anterior a conocer el gesto');
select throws_ok($$ select enviar_verificacion('00000000-0000-0000-0000-0000000000b8/selfie.jpg') $$, 'P0001', null,
  'ni la ruta de otra persona');
select lives_ok($$ insert into storage.objects (bucket_id, name, owner_id)
  values ('verificaciones', '00000000-0000-0000-0000-0000000000a8/selfie.jpg', '00000000-0000-0000-0000-0000000000a8') $$,
  'Ana sube su selfie');
select lives_ok($$ select enviar_verificacion('00000000-0000-0000-0000-0000000000a8/selfie.jpg') $$, 'y lo envía');
select is(mi_verificacion() ->> 'estado', 'pendiente', 'queda en revisión');
select throws_ok($$ select empezar_verificacion() $$, 'P0001', null, 'una sola solicitud abierta');
select throws_ok($$ select * from verificaciones_pendientes() $$, '42501', null, 'Ana no ve la cola de moderación');
select throws_ok($$ select * from selfies_para_borrar() $$, '42501', null, 'ni la limpieza de selfies');

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*)::int from storage.objects where bucket_id = 'verificaciones'), 0, 'Bea no ve el selfie de Ana');
select throws_ok($$ select resolver_verificacion(1, true) $$, '42501', null, 'ni puede aprobar');

select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is((select count(*)::int from storage.objects where bucket_id = 'verificaciones'), 2, 'moderación ve los selfies');
select is((select usuario from verificaciones_pendientes()), 'ana', 'y la solicitud en su cola');
select is(resolver_verificacion((select id from verificaciones_pendientes()), true),
  '00000000-0000-0000-0000-0000000000a8/selfie.jpg', 'aprueba y recibe la ruta para borrar el selfie');

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*)::int from verificados(array['00000000-0000-0000-0000-0000000000a8'::uuid])), 1,
  'Bea ve que Ana está verificada');

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select ok(exportar_mis_datos() -> 'verificaciones' @> '[{"estado": "aprobada"}]'::jsonb, 'sale en la exportación de datos');

-- Otro fichero con el mismo nombre (borrar y volver a subir): ya no es la foto revisada.
reset role;
update storage.objects set id = gen_random_uuid() where name = '00000000-0000-0000-0000-0000000000a8/perfil.jpg';
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*)::int from verificados(array['00000000-0000-0000-0000-0000000000a8'::uuid])), 0,
  'si cambia el fichero de la foto, la marca deja de valer');
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is(mi_verificacion() ->> 'verificado', 'false', 'también para Ana');
reset role;
update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a8/otra.jpg' where id = '00000000-0000-0000-0000-0000000000a8';
select ok(not (select verificado from perfiles where id = '00000000-0000-0000-0000-0000000000a8'),
  'al cambiar de foto se pierde la marca');

-- Moderación no se aprueba a sí misma.
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select empezar_verificacion();
insert into storage.objects (bucket_id, name, owner_id)
values ('verificaciones', '00000000-0000-0000-0000-0000000000c8/selfie.jpg', '00000000-0000-0000-0000-0000000000c8');
select enviar_verificacion('00000000-0000-0000-0000-0000000000c8/selfie.jpg');
select throws_ok($$ select resolver_verificacion((select id from verificaciones_pendientes()), true) $$, 'P0001', null,
  'moderación no puede aprobar su propia verificación');

-- Limpieza: los selfies sin solicitud en revisión y de hace más de un día se borran.
reset role;
insert into storage.objects (bucket_id, name, owner_id, created_at)
values ('verificaciones', '00000000-0000-0000-0000-0000000000b8/olvidado.jpg', '00000000-0000-0000-0000-0000000000b8',
        now() - interval '2 days');
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select is(array(select selfies_para_borrar()), array['00000000-0000-0000-0000-0000000000b8/olvidado.jpg'],
  'moderación recibe solo los selfies huérfanos antiguos');

select * from finish();
rollback;
