-- Grupos en tarjetas: descartar, recuperar (Premium), filtros y límite diario.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(15);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a8', 'ana8@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b8', 'bea8@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c8', 'carla8@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text, ruta text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', ruta, current_date + 20, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

create or replace function pg_temp.veo(g text) returns boolean language sql as $$
  select exists (select 1 from public.descubrir_grupos() where id = current_setting(g)::bigint);
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a8', 'ana_ocho', 'frances');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b8', 'bea_ocho', 'frances');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c8', 'carla_ocho', 'norte');

-- Ana organiza uno a pie en el Francés; Carla uno en bici en el Norte.
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select set_config('prueba.pie', crear_grupo('Meseta a pie', '', 'pie', 'tranquilo', current_date + 21, 6)::text, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000c8');
select set_config('prueba.bici', crear_grupo('Norte en bici', '', 'bici', 'rapido', current_date + 21, 6)::text, true);

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select ok(pg_temp.veo('prueba.pie') and pg_temp.veo('prueba.bici'), 'Bea ve los dos grupos');
select is((select id from descubrir_grupos() limit 1), current_setting('prueba.pie')::bigint,
  'primero el de su ruta y sus fechas');
select ok(not exists (select 1 from descubrir_grupos(50, true) where id = current_setting('prueba.bici')::bigint),
  'con «solo mi ruta» no sale el del Norte');
select ok(not exists (select 1 from descubrir_grupos(50, false, 'pie') where id = current_setting('prueba.bici')::bigint),
  'con «a pie» no sale el de bici');

select lives_ok(format('select descartar_grupo(%s)', current_setting('prueba.pie')), 'Bea dice «no» al grupo a pie');
select lives_ok(format('select descartar_grupo(%s)', current_setting('prueba.pie')), 'decirlo dos veces no falla');
select ok(not pg_temp.veo('prueba.pie'), 'el grupo descartado ya no sale');
select is(exportar_mis_datos() -> 'grupos_descartados' -> 0 ->> 'grupo', 'Meseta a pie',
  'los descartes salen en la exportación de sus datos');
select throws_ok($$ select * from grupos_descartados $$, '42501', null, 'nadie lee la tabla de descartes directamente');

-- Sin Premium (fuera de la beta y sin pase) no se recuperan.
reset role;
create or replace function public.premium_en_beta() returns boolean language sql stable set search_path = '' as $$ select false $$;
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select throws_ok('select recuperar_grupos_descartados()', 'P0001', null, 'sin Pase del Camino no se recuperan los descartados');

reset role;
insert into public.derechos (usuario_id, plan, valido_hasta, origen)
values ('00000000-0000-0000-0000-0000000000b8', 'premium', now() + interval '30 days', 'prueba');
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is(recuperar_grupos_descartados(), 1, 'con el Pase, vuelve el grupo descartado');
select ok(pg_temp.veo('prueba.pie'), 'y vuelve a salir en Descubre');

-- Límite diario: pedir y retirar no sirve para saltárselo.
select lives_ok(format($$
  do $do$ begin
    for i in 1..10 loop
      perform public.solicitar_unirse(%1$s);
      perform public.salir_grupo(%1$s);
    end loop;
  end $do$ $$, current_setting('prueba.pie')), '10 solicitudes en un día, aunque se retiren');
select throws_ok(format('select solicitar_unirse(%s)', current_setting('prueba.pie')), 'P0001',
  'Has pedido plaza en muchos grupos hoy. Vuelve a intentarlo mañana.', 'la undécima del día no se puede');
select is(jsonb_array_length(exportar_mis_datos() -> 'solicitudes_plaza'), 10,
  'las horas de las solicitudes salen en la exportación');

select * from finish();
rollback;
