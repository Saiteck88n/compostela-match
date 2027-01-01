-- Limpieza de fotos que no usa nadie y tope a los datos libres de la cuenta.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(14);

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('f0700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

-- 1: moderación. 2: una persona con fotos. 3: cuenta que ya no existe.
insert into auth.users (id, email) select pg_temp.u(n), 'limpieza' || n || '@example.test' from generate_series(1, 2) n;
insert into public.moderadores (usuario_id) values (pg_temp.u(1));
insert into storage.objects (bucket_id, name, owner_id, created_at, updated_at)
select 'fotos', pg_temp.u(x.n) || '/' || x.f || '.jpg', pg_temp.u(x.n)::text, now() - x.hace, now() - x.hace
from (values (2, 'perfil', interval '9 days'), (2, 'segunda', '9 days'), (2, 'grupo-a', '9 days'), (2, 'prueba', '9 days'), (2, 'denunciada', '9 days'),
  (2, 'vieja', '2 days'), (2, 'recien', '1 hour'), (3, 'huerfana', '1 hour')) x (n, f, hace);
insert into storage.objects (bucket_id, name, owner_id, created_at, updated_at)
values ('verificaciones', pg_temp.u(2) || '/selfie.jpg', pg_temp.u(2)::text, now() - interval '9 days', now() - interval '9 days');

insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, dias, foto_path)
select pg_temp.u(n), 'Limpieza' || n, 30, current_date - interval '30 years', 'frances', 20,
  case when n = 2 then pg_temp.u(2) || '/perfil.jpg' end from generate_series(1, 2) n;
insert into public.perfil_fotos (usuario_id, orden, foto_path) values (pg_temp.u(2), 1, pg_temp.u(2) || '/segunda.jpg');
insert into public.grupos (creador_id, nombre, modo, ritmo, ruta_id, plazas, foto_path)
values (pg_temp.u(2), 'Grupo', 'pie', 'moderado', 'frances', 4, pg_temp.u(2) || '/grupo-a.jpg');
insert into public.denuncias (denunciante_id, denunciado_id, motivo, foto_path) values (pg_temp.u(1), pg_temp.u(2), 'otro', pg_temp.u(2) || '/prueba.jpg');
insert into public.fotos_denunciadas (denuncia_id, denunciante_id, denunciado_id, ambito, rutas, oculta)
select id, pg_temp.u(1), pg_temp.u(2), 'perfil', array[pg_temp.u(2) || '/denunciada.jpg'], false from public.denuncias where denunciado_id = pg_temp.u(2);

select pg_temp.como(pg_temp.u(1));
select is(
  (select string_agg(split_part(f, '/', 2), ', ' order by f) from public.fotos_por_borrar() f where f like 'f0700000%'),
  'vieja.jpg, huerfana.jpg', 'se limpian las que no usa nadie y las de cuentas borradas; ni las puestas, ni las recién subidas, ni las pruebas');
select is(
  (select string_agg(split_part(name, '/', 2), ', ' order by name) from storage.objects where bucket_id = 'fotos' and name like 'f0700000%'),
  'vieja.jpg, huerfana.jpg', 'moderación solo alcanza esos ficheros');
select ok(not public.foto_retirada(pg_temp.u(2) || '/perfil.jpg'), 'la foto de perfil en uso no se puede borrar');
select ok(not public.foto_retirada(pg_temp.u(2) || '/selfie.jpg'), 'los selfies no entran por aquí');
reset role;

update public.denuncias set estado = 'descartada' where denunciado_id = pg_temp.u(2);
update public.fotos_denunciadas set estado = 'descartada' where denunciado_id = pg_temp.u(2);
select pg_temp.como(pg_temp.u(1));
select is((select count(*)::int from public.fotos_por_borrar() f where f like 'f0700000%'), 4, 'al resolver la denuncia, sus fotos sin usar también se limpian');

reset role;
update public.fotos_denunciadas set estado = 'confirmada', rutas = array[pg_temp.u(3) || '/huerfana.jpg'] where denunciado_id = pg_temp.u(2);
select pg_temp.como(pg_temp.u(1));
select is((select f from public.fotos_por_borrar() f limit 1), pg_temp.u(3) || '/huerfana.jpg', 'las retiradas por moderación van primero aunque sean más nuevas');

select pg_temp.como(pg_temp.u(2));
select is((select count(*)::int from public.fotos_por_borrar()), 0, 'quien no modera no recibe la lista');
select ok(not public.foto_retirada(pg_temp.u(3) || '/huerfana.jpg'), 'ni puede tocar las fotos de otras personas');
select throws_ok(format('select public.foto_sobra(%L, now())', pg_temp.u(3) || '/huerfana.jpg'), '42501', null, 'la función interna no se puede llamar');
reset role;

-- Borrar la cuenta sin pasar por la app.
select pg_temp.como(pg_temp.u(2));
select lives_ok('select public.borrar_mi_cuenta()', 'la cuenta se borra aunque queden fotos');
select pg_temp.como(pg_temp.u(1));
select is((select count(*)::int from public.fotos_por_borrar() f where f like 'f0700000%'), 8, 'y sus fotos pasan enteras a la limpieza');
reset role;

-- Datos libres de la cuenta.
select lives_ok(format('update auth.users set raw_user_meta_data = ''{"email_verified": true}'' where id = %L', pg_temp.u(1)), 'los datos normales de la cuenta caben');
select throws_ok(format('update auth.users set raw_user_meta_data = jsonb_build_object(''x'', repeat(''a'', 5000)) where id = %L', pg_temp.u(1)),
  '23514', null, 'pero no se puede usar como almacén');
select throws_ok(format('insert into auth.users (id, email, raw_user_meta_data) values (%L, ''x@example.test'', jsonb_build_object(''x'', repeat(''a'', 5000)))', pg_temp.u(4)),
  '23514', null, 'tampoco al crear la cuenta');
select * from finish();
rollback;
