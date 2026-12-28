-- Tests de «Hoy estoy en…»: la etapa solo la ven las conexiones; el resto, nada.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(20);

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
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', current_date - 3, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a5', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b5', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c5', 'carla');
-- Carla aún no ha empezado su viaje.
reset role;
update perfiles set fecha_inicio = current_date + 30 where id = '00000000-0000-0000-0000-0000000000c5';

-- Marcar
select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select lives_ok($$ select marcar_etapa_hoy(5) $$, 'Ana marca que hoy está en la etapa 5');
select throws_ok($$ select marcar_etapa_hoy(0) $$, '23514', null, 'no hay etapa 0');
select throws_ok($$ update perfiles set etapa_hoy = 7 where id = '00000000-0000-0000-0000-0000000000a5' $$,
  '42501', null, 'la etapa no se cambia directamente (sin el límite diario)');
select throws_ok($$ update perfiles set cambios_etapa_hoy = 0 where id = '00000000-0000-0000-0000-0000000000a5' $$,
  '42501', null, 'ni se reinicia el contador a mano');
select throws_ok($$ select etapa_de_hoy('00000000-0000-0000-0000-0000000000b5') $$,
  '42501', null, 'ni se consulta la de otra persona');
select is(mi_etapa_hoy(), 5::smallint, 'Ana consulta la suya');

select pg_temp.como('00000000-0000-0000-0000-0000000000c5');
select throws_ok($$ select marcar_etapa_hoy(5) $$, 'P0001', null,
  'quien no está de viaje no puede marcar etapa (ni sondear desde casa)');
select is((select count(*) from perfiles where id = '00000000-0000-0000-0000-0000000000a5')::int, 0,
  'ni leer la fila (y la etapa) de otra persona');

-- Cerca, sin revelar la etapa
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select cerca_hoy from descubrir_perfiles() where usuario = 'ana'), false,
  'si Bea no ha marcado su etapa, no ve a nadie cerca');
select lives_ok($$ select marcar_etapa_hoy(6) $$, 'Bea marca la etapa 6');
select is((select cerca_hoy from descubrir_perfiles() where usuario = 'ana'), false,
  'aunque Ana esté a una etapa, no se dice: no son conexión');
select lives_ok($$ select marcar_etapa_hoy(9) $$, 'Bea avanza a la 9');
select is((select cerca_hoy from descubrir_perfiles() where usuario = 'ana'), false, 'ni al moverse');
select lives_ok($$ select marcar_etapa_hoy(4) $$, 'tercer cambio del día');
select throws_ok($$ select marcar_etapa_hoy(5) $$, 'P0001', null,
  'el cuarto no: así no se puede buscar a nadie probando etapas');
set local timezone = 'Pacific/Kiritimati';
select throws_ok($$ select marcar_etapa_hoy(5) $$, 'P0001', null,
  'ni cambiando la zona horaria para reiniciar el día');
set local timezone = 'UTC';
select lives_ok($$ select marcar_etapa_hoy(null) $$, 'quitarla siempre se puede');

-- Las conexiones sí ven la etapa exacta
select decidir('00000000-0000-0000-0000-0000000000a5', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select decidir('00000000-0000-0000-0000-0000000000b5', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select etapa_hoy from mis_conexiones() where usuario = 'ana'), 5::smallint,
  'una conexión ve en qué etapa está hoy');

-- Caduca al acabar el día
reset role;
update perfiles set etapa_hoy_dia = current_date - 1 where id = '00000000-0000-0000-0000-0000000000a5';
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select etapa_hoy from mis_conexiones() where usuario = 'ana'), null::smallint,
  'la etapa de ayer ya no se enseña');

-- Cambiar de ruta borra la etapa marcada
reset role;
update perfiles set etapa_hoy_dia = current_date, etapa_hoy = 5 where id = '00000000-0000-0000-0000-0000000000a5';
update perfiles set ruta_id = 'norte' where id = '00000000-0000-0000-0000-0000000000a5';
select is((select etapa_hoy from perfiles where id = '00000000-0000-0000-0000-0000000000a5'), null::smallint,
  'al cambiar de ruta se borra la etapa de hoy');

select * from finish();
rollback;
