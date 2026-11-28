-- Tests de «Hoy estoy en…»: cerca de ti sin revelar la etapa a desconocidos.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(14);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a5', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b5', 'bea@test.local', 'authenticated', 'authenticated');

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

-- Marcar
select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select lives_ok($$ select marcar_etapa_hoy(5) $$, 'Ana marca que hoy está en la etapa 5');
select throws_ok($$ select marcar_etapa_hoy(0) $$, '23514', null, 'no hay etapa 0');
select throws_ok($$ update perfiles set etapa_hoy = 7 where id = '00000000-0000-0000-0000-0000000000a5' $$,
  '42501', null, 'la etapa no se cambia directamente (sin el límite diario)');
select throws_ok($$ select etapa_de_hoy('00000000-0000-0000-0000-0000000000b5') $$,
  '42501', null, 'ni se consulta la de otra persona');

-- Cerca, sin revelar la etapa
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select cerca_hoy from descubrir_perfiles() where usuario = 'ana'), false,
  'si Bea no ha marcado su etapa, no ve a nadie cerca');
select lives_ok($$ select marcar_etapa_hoy(6) $$, 'Bea marca la etapa 6');
select is((select cerca_hoy from descubrir_perfiles() where usuario = 'ana'), true,
  'y ve que Ana está cerca hoy (a una etapa)');
select lives_ok($$ select marcar_etapa_hoy(9) $$, 'Bea avanza a la 9');
select is((select cerca_hoy from descubrir_perfiles() where usuario = 'ana'), false, 'y ya no está cerca');
select lives_ok($$ select marcar_etapa_hoy(4) $$, 'tercer cambio del día');
select throws_ok($$ select marcar_etapa_hoy(5) $$, 'P0001', null,
  'el cuarto no: así no se puede buscar a nadie probando etapas');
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

select * from finish();
rollback;
