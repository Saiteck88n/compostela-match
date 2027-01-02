-- Sellos de la credencial: se ponen al marcar la etapa, solo los ve su dueño.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(15);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a8', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b8', 'bea@test.local', 'authenticated', 'authenticated');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a8', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b8', 'bea');

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select lives_ok($$ select marcar_etapa_hoy(4) $$, 'Ana marca la etapa 4');
select is((select count(*) from sellos)::int, 1, 'y le queda el sello');
select lives_ok($$ select marcar_etapa_hoy(5) $$, 'cambia a la 5');
select is((select array_agg(etapa order by etapa) from sellos), array[4, 5]::smallint[], 'tiene los dos sellos');
select throws_ok($$ insert into sellos (usuario_id, ruta_id, etapa, dia)
  values ('00000000-0000-0000-0000-0000000000a8', 'frances', 30, current_date) $$,
  '42501', null, 'no se puede poner un sello a mano');
select ok((select exportar_mis_datos() -> 'sellos') @> '[{"etapa": 4}]'::jsonb, 'los sellos salen en la exportación');

select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select is((select count(*) from sellos)::int, 0, 'Bea no ve los sellos de Ana');

delete from sellos where usuario_id = '00000000-0000-0000-0000-0000000000a8';

select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select is((select count(*) from sellos)::int, 2, 'ni puede borrarlos');
select lives_ok($$ delete from sellos where etapa = 5 $$, 'Ana puede borrar un sello suyo');

-- Se corrige al día siguiente: sin quitar también la etapa guardada, volver a marcarla no sellaría.
reset role;
update public.perfiles set etapa_hoy_dia = etapa_hoy_dia - 1, cambios_etapa_hoy = 0 where id = '00000000-0000-0000-0000-0000000000a8';
select pg_temp.como('00000000-0000-0000-0000-0000000000a8');
select lives_ok($$ select marcar_etapa_hoy(null) $$, 'quita la etapa que quedó de ayer');
select marcar_etapa_hoy(5);
select ok(exists (select 1 from sellos where etapa = 5), 'y al marcarla de nuevo, se sella');

-- En bici un día junta varias etapas.
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
update perfiles set modo = 'bici', etapa = 3 where id = '00000000-0000-0000-0000-0000000000b8';
select marcar_etapa_hoy(5);
select is((select array_agg(etapa order by etapa) from sellos), array[3, 4, 5]::smallint[], 'en bici se sella desde tu salida hasta donde llegas');
select marcar_etapa_hoy(7);
select is((select array_agg(etapa order by etapa) from sellos), array[3, 4, 5, 6, 7]::smallint[], 'y al día siguiente, desde el último sello');
select marcar_etapa_hoy(30);
select is((select array_agg(etapa order by etapa) from sellos), array[3, 4, 5, 6, 7, 30]::smallint[], 'con un salto grande solo se sella la marcada');
reset role;
update public.perfiles set cambios_etapa_hoy = 0 where id = '00000000-0000-0000-0000-0000000000b8';
select pg_temp.como('00000000-0000-0000-0000-0000000000b8');
select marcar_etapa_hoy(1);
select is((select count(*) from sellos)::int, 7, 'marcar una anterior a la salida sella solo esa');

select * from finish();
rollback;
