-- Abusos de la moderación: cuentas nuevas o sin contacto no ocultan a nadie,
-- y quien es suspendido no vuelve limpio borrando la cuenta.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(9);

insert into auth.users (id, email, aud, role, created_at) values
  ('00000000-0000-0000-0000-0000000000a7', 'victima@test.local', 'authenticated', 'authenticated', now() - interval '9 days'),
  ('00000000-0000-0000-0000-0000000000b7', 'n1@test.local', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000c7', 'n2@test.local', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000d7', 'n3@test.local', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000e7', 'vieja@test.local', 'authenticated', 'authenticated', now() - interval '9 days'),
  ('00000000-0000-0000-0000-0000000000f7', 'Malo@Test.local', 'authenticated', 'authenticated', now() - interval '9 days'),
  ('00000000-0000-0000-0000-000000000017', 'mod@test.local', 'authenticated', 'authenticated', now() - interval '9 days');
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-000000000017');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id)
  values (uid, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;
create or replace function pg_temp.oculto(uid uuid) returns boolean language sql as $$
  select oculto_por_moderacion from public.perfiles where id = uid;
$$;
create or replace function pg_temp.denuncia(de uuid, a uuid, motivo text) returns void language plpgsql as $$
begin
  perform pg_temp.como(de);
  insert into public.denuncias (denunciante_id, denunciado_id, motivo) values (de, a, motivo);
end;
$$;
select pg_temp.alta('00000000-0000-0000-0000-0000000000a7', 'victima');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b7', 'nueva_uno');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c7', 'nueva_dos');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d7', 'nueva_tres');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e7', 'vieja');
select pg_temp.alta('00000000-0000-0000-0000-0000000000f7', 'malo');

-- Tres cuentas recién creadas, aunque hayan coincidido, no ocultan.
reset role;
insert into public.interacciones (de_id, a_id, tipo) values
  ('00000000-0000-0000-0000-0000000000b7', '00000000-0000-0000-0000-0000000000a7', 'pasar'),
  ('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000a7', 'pasar'),
  ('00000000-0000-0000-0000-0000000000d7', '00000000-0000-0000-0000-0000000000a7', 'pasar');
select pg_temp.denuncia('00000000-0000-0000-0000-0000000000b7', '00000000-0000-0000-0000-0000000000a7', 'spam');
select pg_temp.denuncia('00000000-0000-0000-0000-0000000000c7', '00000000-0000-0000-0000-0000000000a7', 'spam');
select pg_temp.denuncia('00000000-0000-0000-0000-0000000000d7', '00000000-0000-0000-0000-0000000000a7', 'spam');
reset role;
select is(pg_temp.oculto('00000000-0000-0000-0000-0000000000a7'), false, 'tres cuentas nuevas no ocultan a nadie');
select is((select count(*) from denuncias where denunciado_id = '00000000-0000-0000-0000-0000000000a7')::int, 3,
  'pero sus denuncias quedan para moderación');

-- Una cuenta antigua sin ningún contacto no oculta con «posible menor».
select pg_temp.denuncia('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000a7', 'menor');
reset role;
select is(pg_temp.oculto('00000000-0000-0000-0000-0000000000a7'), false, 'sin contacto previo, «menor» no oculta al momento');

-- Contacto por mensajes: Malo escribe a Vieja; Vieja lo denuncia.
insert into public.mensajes (de_id, a_id, texto) values
  ('00000000-0000-0000-0000-0000000000f7', '00000000-0000-0000-0000-0000000000e7', 'mensaje ofensivo');
select ok(public.hubo_contacto('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000f7'),
  'un mensaje cuenta como contacto');
select pg_temp.denuncia('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-0000000000f7', 'acoso');

-- Malo, con una denuncia abierta, borra la cuenta: el mensaje queda en la denuncia.
select pg_temp.como('00000000-0000-0000-0000-0000000000f7');
select borrar_mi_cuenta();
reset role;
select is((select count(*) from denuncia_mensajes dm join denuncias d on d.id = dm.denuncia_id
           where d.denunciante_id = '00000000-0000-0000-0000-0000000000e7')::int, 1,
  'al borrar la cuenta, sus mensajes a quien le denunció se guardan en la denuncia');

-- Suspensión: la moderadora confirma y suspende; el email queda vetado.
insert into auth.users (id, email, aud, role, created_at) values
  ('00000000-0000-0000-0000-000000000027', 'reincide@test.local', 'authenticated', 'authenticated', now() - interval '9 days');
select pg_temp.alta('00000000-0000-0000-0000-000000000027', 'reincide');
select pg_temp.denuncia('00000000-0000-0000-0000-0000000000e7', '00000000-0000-0000-0000-000000000027', 'acoso');
reset role;
select set_config('prueba.denuncia',
  (select id::text from public.denuncias where denunciado_id = '00000000-0000-0000-0000-000000000027'), true);
select pg_temp.como('00000000-0000-0000-0000-000000000017');
select lives_ok(format('select moderar_denuncia(%s, %L, true)', current_setting('prueba.denuncia'), 'confirmada'),
  'la moderadora suspende la cuenta');

select pg_temp.como('00000000-0000-0000-0000-000000000027');
select borrar_mi_cuenta();
reset role;
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000000037', ' REINCIDE@test.local', 'authenticated', 'authenticated');
select pg_temp.alta('00000000-0000-0000-0000-000000000037', 'reincide2');
reset role;
select is(pg_temp.oculto('00000000-0000-0000-0000-000000000037'), true,
  'volver con el mismo email (aunque cambien mayúsculas) nace oculto');
select is((select count(*) from cuentas_vetadas)::int, 1, 'se guarda la huella, no el email');

select pg_temp.como('00000000-0000-0000-0000-0000000000e7');
select throws_ok($$ select * from cuentas_vetadas $$, '42501', null, 'nadie lee la lista de vetados');

select * from finish();
rollback;
