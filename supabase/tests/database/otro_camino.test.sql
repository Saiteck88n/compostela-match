-- Preparar otro Camino: guarda el viaje anterior y deja la credencial en blanco.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(27);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000aa', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000ba', 'bea@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
  values (uid, nombre, 30, current_date - interval '30 years', 'frances', public.hoy() - 3, 20);
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000aa', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000ba', 'bea');
select pg_temp.como('00000000-0000-0000-0000-0000000000ba');
select marcar_etapa_hoy(1);
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select marcar_etapa_hoy(1);
select marcar_etapa_hoy(2);

select throws_ok($$ select empezar_otro_camino('frances', 1, hoy() - 1, 10, true) $$, '23514', null, 'la salida no puede ser pasada');
select throws_ok($$ select empezar_otro_camino('frances', 1, hoy() + 30, 90, true) $$, '23514', null, 'ni más días de los permitidos');
select is((select count(*)::int from sellos), 2, 'si falla, los sellos siguen');
select is((select count(*)::int from caminos_hechos), 0, 'y no se guarda nada a medias');

select lives_ok($$ select empezar_otro_camino('portugues', 3, hoy() + 30, 10, true) $$, 'Ana prepara otro Camino');
select is((select ruta_id || '|' || etapa || '|' || (fecha_inicio - hoy()) || '|' || dias from perfiles where id = '00000000-0000-0000-0000-0000000000aa'),
  'portugues|3|30|10', 'su perfil tiene el viaje nuevo');
select is(mi_etapa_hoy(), null::smallint, 'sin etapa de hoy');
select is((select count(*)::int from sellos), 0, 'la credencial queda en blanco');
select is((select ruta_id || '|' || etapas::text from caminos_hechos), 'frances|{1,2}', 'y el viaje anterior queda guardado');
select lives_ok($$ select empezar_otro_camino('portugues', 3, hoy() + 30, 10, true) $$, 'repetirlo no falla');
select is((select count(*)::int from caminos_hechos), 1, 'ni guarda un viaje sin sellos');
select is(jsonb_array_length(exportar_mis_datos() -> 'caminos_hechos'), 1, 'sale en la descarga de datos');
select throws_ok($$ insert into caminos_hechos (usuario_id, ruta_id, desde, dias, etapas) values ('00000000-0000-0000-0000-0000000000aa', 'x', 1, 5, '{1}') $$,
  '42501', null, 'no se escribe a mano');

select pg_temp.como('00000000-0000-0000-0000-0000000000ba');
select is((select count(*)::int from caminos_hechos), 0, 'Bea no ve los Caminos de Ana');
delete from caminos_hechos;
select is((select count(*)::int from sellos), 1, 'y conserva sus sellos');
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select is((select count(*)::int from caminos_hechos), 1, 'Bea no ha podido borrarlos');
delete from caminos_hechos;
select is((select count(*)::int from caminos_hechos), 0, 'Ana sí puede');

-- Sellos de otra vez en la ruta nueva: se guardan aparte y no cuentan.
reset role;
insert into sellos (usuario_id, ruta_id, etapa, dia) values ('00000000-0000-0000-0000-0000000000aa', 'frances', 7, hoy() - 200);
insert into interacciones (de_id, a_id, tipo) values ('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ba', 'juntos'), ('00000000-0000-0000-0000-0000000000ba', '00000000-0000-0000-0000-0000000000aa', 'juntos');
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
select lives_ok($$ select empezar_otro_camino('frances', 1, hoy() + 40, 10, false) $$, 'Ana vuelve a su primera ruta');
select is((select count(*)::int from sellos), 0, 'el sello antiguo no cuenta');
select is((select etapas::text || (fecha_inicio is null) from caminos_hechos), '{7}true', 'queda guardado sin fechas');
select is((select visible from perfiles where id = '00000000-0000-0000-0000-0000000000aa'), false, 'y respeta si no quiere aparecer');

-- Conexiones: las vigentes siguen; las caducadas no reviven al cambiar de fechas.
reset role;
select ok(son_conexion('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ba'), 'una conexión vigente sigue');
alter table perfiles disable trigger perfiles_soltar_conexiones_caducadas;
update perfiles set fecha_inicio = current_date - 15, dias = 34, cambios_viaje = 0, fechas_cambiadas_dia = null where id = '00000000-0000-0000-0000-0000000000aa';
alter table perfiles enable trigger perfiles_soltar_conexiones_caducadas;
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
update perfiles set dias = 5 where id = '00000000-0000-0000-0000-0000000000aa';
update perfiles set dias = 34 where id = '00000000-0000-0000-0000-0000000000aa';
reset role;
select ok(son_conexion('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ba'), 'un despiste corregido el mismo día no borra conexiones');
alter table perfiles disable trigger perfiles_soltar_conexiones_caducadas;
update perfiles set fecha_inicio = current_date - 60, dias = 10, cambios_viaje = 0, fechas_cambiadas_dia = null where id = '00000000-0000-0000-0000-0000000000aa';
alter table perfiles enable trigger perfiles_soltar_conexiones_caducadas;
select ok(not son_conexion('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ba'), 'pasado el viaje, caduca');
select pg_temp.como('00000000-0000-0000-0000-0000000000aa');
update perfiles set fecha_inicio = current_date + 50 where id = '00000000-0000-0000-0000-0000000000aa';
reset role;
select ok(not son_conexion('00000000-0000-0000-0000-0000000000aa', '00000000-0000-0000-0000-0000000000ba'), 'y no revive al poner fechas nuevas');
select is((select count(*)::int from interacciones where '00000000-0000-0000-0000-0000000000aa' in (de_id, a_id)), 0, 'hay que volver a elegirse');

reset role;
set local role anon;
select throws_ok($$ select empezar_otro_camino('frances', 1, null, 10, true) $$, '42501', null, 'sin sesión no se puede');

select * from finish();
rollback;
