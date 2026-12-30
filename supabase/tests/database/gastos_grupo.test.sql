-- Gastos del grupo.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(29);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a4', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b4', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c4', 'carla@test.local', 'authenticated', 'authenticated');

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
create or replace function pg_temp.g() returns bigint language sql as $$ select current_setting('prueba.g')::bigint $$;
-- La cuenta de esa persona en el grupo, según quien pregunta.
create or replace function pg_temp.cuenta(n text) returns bigint language sql as $$
  select (p ->> 'id')::bigint from jsonb_array_elements(gastos_grupo(pg_temp.g()) -> 'personas') p where p ->> 'nombre' = n;
$$;
select pg_temp.alta('00000000-0000-0000-0000-0000000000a4', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b4', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c4', 'carla');

select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select set_config('prueba.g', crear_grupo('Meseta', '', 'pie', 'moderado', current_date + 20, 4, 'frances', 1, false, current_date + 29)::text, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select solicitar_unirse(pg_temp.g());
select throws_ok($$ select gastos_grupo(pg_temp.g()) $$, '42501', null, 'con la plaza pendiente no se ven los gastos');
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select responder_solicitud(pg_temp.g(), '00000000-0000-0000-0000-0000000000b4', true);
select is(jsonb_array_length(gastos_grupo(pg_temp.g()) -> 'personas'), 2, 'salen las dos personas del grupo');
select set_config('prueba.a', pg_temp.cuenta('ana')::text, true), set_config('prueba.b', pg_temp.cuenta('bea')::text, true);
create or replace function pg_temp.a() returns bigint language sql as $$ select current_setting('prueba.a')::bigint $$;
create or replace function pg_temp.b() returns bigint language sql as $$ select current_setting('prueba.b')::bigint $$;

select lives_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', ' Cena   en Sarria ', 1001, pg_temp.a(), array[pg_temp.a(), pg_temp.b()], array[501, 500]) $$, 'se apunta un gasto');
select is(gastos_grupo(pg_temp.g()) #>> '{gastos,0,concepto}', 'Cena en Sarria', 'con el texto limpio');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 1000, pg_temp.a(), array[pg_temp.a(), pg_temp.b()], array[501, 500]) $$, '23514', null, 'las partes tienen que sumar el total');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 1000, pg_temp.a(), array[pg_temp.a(), pg_temp.a()], array[500, 500]) $$, '23514', null, 'sin repetir persona');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 1000, pg_temp.a(), array[pg_temp.a(), pg_temp.b()], array[1500, -500]) $$, '23514', null, 'ni partes negativas');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', ' ', 1000, pg_temp.a(), array[pg_temp.b()], array[1000]) $$, '23514', null, 'ni sin concepto');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 1000, pg_temp.a(), array[pg_temp.b() + 1000], array[1000]) $$, '23514', null, 'ni con alguien de fuera');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 1000001, pg_temp.a(), array[pg_temp.b()], array[1000001]) $$, '23514', null, 'ni más de 10.000 €');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', null, pg_temp.a(), array[pg_temp.b()], array[1000]) $$, '23514', null, 'ni sin importe');
select throws_ok($$ select * from grupo_gastos $$, '42501', null, 'la tabla no se lee directamente');

-- Otra persona del grupo y una de fuera
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok(not (gastos_grupo(pg_temp.g()) #>> '{gastos,0,puedo_borrar}')::boolean, 'quien no lo apuntó no lo borra');
select throws_ok($$ select borrar_gasto((gastos_grupo(pg_temp.g()) #>> '{gastos,0,id}')::bigint) $$, '42501', null, 'tampoco a mano');
select lives_ok($$ select apuntar_gasto(pg_temp.g(), 'pago', 'texto', 500, pg_temp.b(), array[pg_temp.a()], array[500]) $$, 'apunta que ha devuelto su parte');
select is(gastos_grupo(pg_temp.g()) #>> '{gastos,0,concepto}', null, 'un pago no lleva texto');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'pago', '', 500, pg_temp.b(), array[pg_temp.b()], array[500]) $$, '23514', null, 'nadie se paga a sí mismo');
select pg_temp.como('00000000-0000-0000-0000-0000000000c4');
select throws_ok($$ select gastos_grupo(pg_temp.g()) $$, '42501', null, 'alguien de fuera no ve nada');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 100, pg_temp.a(), array[pg_temp.b()], array[100]) $$, '42501', null, 'ni apunta');

-- Bloqueo: cuadran las cuentas, sin nombre ni texto
reset role;
insert into public.bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000a4');
select pg_temp.como('00000000-0000-0000-0000-0000000000b4');
select ok(gastos_grupo(pg_temp.g())::text !~ 'ana|Cena', 'no se ve el nombre ni lo que escribe alguien bloqueado');
select is((gastos_grupo(pg_temp.g()) #>> '{gastos,1,centimos}')::int, 1001, 'pero sí el importe');
select ok(exportar_mis_datos() -> 'gastos_grupo' @> '[{"mi_parte_centimos": 500, "pague_yo": false}]', 'y van en la descarga de datos');
reset role;
delete from public.bloqueos;

-- Quien recibe un pago puede quitarlo
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select lives_ok($$ select borrar_gasto((gastos_grupo(pg_temp.g()) #>> '{gastos,0,id}')::bigint) $$, 'quien recibe un pago puede quitarlo');

-- Alguien borra su cuenta: los importes siguen, sin nombre
reset role;
delete from auth.users where id = '00000000-0000-0000-0000-0000000000b4';
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is(jsonb_array_length(gastos_grupo(pg_temp.g()) -> 'personas'), 2, 'al borrar una cuenta no se descuadra nada');
select ok(gastos_grupo(pg_temp.g())::text !~ 'bea', 'y ya no sale su nombre');
select throws_ok($$ select apuntar_gasto(pg_temp.g(), 'gasto', 'X', 100, pg_temp.a(), array[pg_temp.b()], array[100]) $$, '23514', null, 'ni entra en gastos nuevos');

-- Grupo caducado: se leen, no se tocan
reset role;
update public.grupos set fecha_inicio = current_date - 60, dias = 10 where id = pg_temp.g();
select pg_temp.como('00000000-0000-0000-0000-0000000000a4');
select is(jsonb_array_length(gastos_grupo(pg_temp.g()) -> 'gastos'), 1, 'caducado, se siguen viendo');
select throws_ok($$ select borrar_gasto((gastos_grupo(pg_temp.g()) #>> '{gastos,0,id}')::bigint) $$, '42501', null, 'pero no se cambian');
reset role;
delete from public.grupos where id = pg_temp.g();
select is((select count(*) from public.grupo_gastos)::int + (select count(*) from public.grupo_cuentas)::int, 0, 'se borran con el grupo');

select * from finish();
rollback;
