-- Avisos push: cada uno gestiona sus dispositivos y preferencias; nadie lee los de otros.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(16);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'bea@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', current_date - 3, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea');

select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select lives_ok($$ select registrar_aviso_push('https://push.example.com/abc', repeat('p', 40), repeat('a', 16), 'en') $$,
  'Ana activa los avisos en su móvil');
select ok(aviso_push_activo('https://push.example.com/abc'), 'y consta como activo');
select throws_ok($$ select * from suscripciones_push $$, '42501', null, 'nadie lee la tabla directamente');
select throws_ok($$ select registrar_aviso_push('http://inseguro.example.com/x', repeat('p', 40), repeat('a', 16), 'es') $$,
  '23514', null, 'solo endpoints https');

select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select ok(not aviso_push_activo('https://push.example.com/abc'), 'Bea no ve el dispositivo de Ana');
select lives_ok($$ select borrar_aviso_push('https://push.example.com/abc') $$, 'Bea intenta borrarlo');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select ok(aviso_push_activo('https://push.example.com/abc'), 'pero sigue siendo de Ana');

select lives_ok($$ update perfiles set aviso_mensajes = false where id = '00000000-0000-0000-0000-0000000000a9' $$,
  'Ana apaga los avisos de mensajes');
select ok((select exportar_mis_datos() -> 'avisos_dispositivos') @> '[{"idioma": "en"}]'::jsonb,
  'sus dispositivos salen en la exportación');
select lives_ok($$ select borrar_aviso_push('https://push.example.com/abc') $$, 'Ana desactiva');
select ok(not aviso_push_activo('https://push.example.com/abc'), 'y ya no está activo');

-- preparar_aviso: solo para el servidor; comprueba el hecho y no repite.
select lives_ok($$ select registrar_aviso_push('https://push.example.com/abc', repeat('p', 40), repeat('a', 16), 'en') $$,
  'Ana vuelve a activar');
select throws_ok($$ select * from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9') $$, '42501', null, 'un usuario no puede llamar a preparar_aviso');
reset role;
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'sin conexión mutua no hay aviso');
insert into interacciones (de_id, a_id, tipo) values
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9', 'juntos'),
  ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a9', 'juntos');
select is((select de_nombre from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9')), 'bea', 'con conexión mutua se avisa a Ana de que es Bea');
select is((select count(*) from preparar_aviso('00000000-0000-0000-0000-0000000000b9', 'conexion', null,
  '00000000-0000-0000-0000-0000000000a9'))::int, 0, 'y no se repite');

select * from finish();
rollback;
