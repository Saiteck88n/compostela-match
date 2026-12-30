-- Tests de seguridad de perfiles, consentimientos, fotos y derechos RGPD.
-- Se ejecutan con `supabase test db` (pgTAP) en una transacción que se deshace.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(63);

-- Aquí se prueban las reglas del nombre; que no se pueda cambiar, en nombre_fijo.test.sql.
alter table public.perfiles disable trigger nombre_fijo;

-- ---------------------------------------------------------------------------
-- Preparación: dos usuarios de prueba (Ana y Bea)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-0000-0000-00000000000a', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

create or replace function pg_temp.sin_sesion() returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
$$;

-- ---------------------------------------------------------------------------
-- Estructura
-- ---------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.perfiles'::regclass),
  'RLS activo en perfiles');
select ok((select relrowsecurity from pg_class where oid = 'public.consentimientos'::regclass),
  'RLS activo en consentimientos');
select ok(not (select public from storage.buckets where id = 'fotos'),
  'el bucket de fotos es privado');
select is((select file_size_limit from storage.buckets where id = 'fotos'), 1048576::bigint,
  'las fotos tienen límite de 1 MB');

-- ---------------------------------------------------------------------------
-- Alta de perfiles
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-00000000000a');

select lives_ok($$
  insert into perfiles (id, usuario, edad, fecha_inicio, ruta_id, origen, foto_path)
  values ('00000000-0000-0000-0000-00000000000a', 'ana_camino', 30, '2027-09-16', 'frances', 'Lugo',
          '00000000-0000-0000-0000-00000000000a/perfil.jpg')
$$, 'Ana crea su perfil');

insert into consentimientos (usuario_id, tipo, version, aceptado)
values ('00000000-0000-0000-0000-00000000000a', 'terminos', '1', true);

select is((select creado_en::date from perfiles where id = '00000000-0000-0000-0000-00000000000a'), current_date,
  'la fecha de alta la pone la base de datos');

-- Días disponibles: de 1 a 45 (nunca 0 ni negativo: el viaje acabaría antes de salir).
select lives_ok($$
  update perfiles set dias = 1 where id = '00000000-0000-0000-0000-00000000000a'
$$, 'se puede tener 1 día disponible');
select throws_ok($$
  update perfiles set dias = 0 where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'no se admiten 0 días');
select throws_ok($$
  update perfiles set dias = 46 where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'no se admiten más de 45 días');
update perfiles set dias = 20 where id = '00000000-0000-0000-0000-00000000000a';

select throws_ok($$
  update perfiles set foto_path = '00000000-0000-0000-0000-00000000000a/../otra/x.jpg'
  where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'la ruta de la foto no admite saltos de carpeta');

select throws_ok($$
  insert into perfiles (id, usuario, edad)
  values ('00000000-0000-0000-0000-00000000000b', 'suplantada', 30)
$$, '42501', null, 'Ana no puede crear un perfil a nombre de Bea');

select throws_ok($$
  update perfiles set edad = 17 where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'la base de datos rechaza menores de 18');

select throws_ok($$
  update perfiles set usuario = 'a' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre de usuario demasiado corto');

select throws_ok($$
  update perfiles set usuario = 'ana<script>' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre de usuario con caracteres no permitidos');

-- Nombres compuestos: espacios sueltos y tildes sí; dobles o en los extremos, no.
select lives_ok($$
  update perfiles set usuario = 'José Luis' where id = '00000000-0000-0000-0000-00000000000a'
$$, 'nombre compuesto con tilde');

select throws_ok($$
  update perfiles set usuario = 'Ana  Camino' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con espacios dobles');

select throws_ok($$
  update perfiles set usuario = ' Ana' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con espacio al principio');

select throws_ok($$
  update perfiles set usuario = 'Ana ' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con espacio al final');

select throws_ok($$
  update perfiles set usuario = E'Ana	Camino' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con tabulador');

select throws_ok($$
  update perfiles set usuario = E'Ana Camino' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con espacio duro');

select throws_ok($$
  update perfiles set usuario = E'José' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con tilde descompuesta (NFD)');

select throws_ok($$
  update perfiles set usuario = E'Ana😀' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con emoji');

select throws_ok($$
  update perfiles set usuario = E'Ana×' where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'nombre con signo de multiplicar');

select lives_ok($$
  update perfiles set usuario = 'ana_camino.88-x' where id = '00000000-0000-0000-0000-00000000000a'
$$, 'guion, punto y guion bajo valen');

select lives_ok($$
  update perfiles set usuario = 'ana_camino' where id = '00000000-0000-0000-0000-00000000000a'
$$, 'se restaura el nombre de prueba');

select throws_ok($$
  update perfiles set foto_path = '00000000-0000-0000-0000-00000000000b/x.jpg'
  where id = '00000000-0000-0000-0000-00000000000a'
$$, '23514', null, 'la foto tiene que estar en la carpeta propia');

select throws_ok($$
  update perfiles set creado_en = now() - interval '1 year'
  where id = '00000000-0000-0000-0000-00000000000a'
$$, '42501', null, 'no se pueden tocar las fechas de control');

select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select throws_ok($$
  insert into perfiles (id, usuario, edad, actualizado_en)
  values ('00000000-0000-0000-0000-00000000000b', 'bea_trampa', 41, '2100-01-01')
$$, '42501', null, 'no se puede crear un perfil con fechas inventadas (para salir el primero)');

select lives_ok($$
  insert into perfiles (id, usuario, edad, ruta_id)
  values ('00000000-0000-0000-0000-00000000000b', 'bea_norte', 41, 'frances')
$$, 'Bea crea su perfil');

select throws_ok($$
  update perfiles set usuario = 'ANA_CAMINO' where id = '00000000-0000-0000-0000-00000000000b'
$$, '23505', null, 'no se repite un nombre de usuario aunque cambien las mayúsculas');

select throws_ok($$
  update perfiles set usuario = 'Ana Camino' where id = '00000000-0000-0000-0000-00000000000b'
$$, '23505', null, 'ni cambiando _ por un espacio');

select throws_ok($$
  update perfiles set usuario = 'ÁNA.CAMINO' where id = '00000000-0000-0000-0000-00000000000b'
$$, '23505', null, 'ni con tildes y puntos (suplantación)');

-- ---------------------------------------------------------------------------
-- Aislamiento entre usuarios
-- ---------------------------------------------------------------------------
select is((select count(*) from perfiles)::int, 1,
  'Bea solo ve su propio perfil en la tabla');

select is_empty($$ select 1 from perfiles where id = '00000000-0000-0000-0000-00000000000a' $$,
  'Bea no puede leer el perfil completo de Ana');

update perfiles set descripcion = 'hackeado' where id = '00000000-0000-0000-0000-00000000000a';
select throws_ok($$ delete from perfiles where id = '00000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'nadie puede borrar perfiles por la API');

-- ---------------------------------------------------------------------------
-- Descubrir: solo para quien participa y solo datos públicos
-- ---------------------------------------------------------------------------
select is((select count(*) from descubrir_perfiles())::int, 0,
  'sin aceptar los términos no se puede descubrir a nadie');

select throws_ok($$
  insert into consentimientos (usuario_id, tipo, version, aceptado, registrado_en)
  values ('00000000-0000-0000-0000-00000000000b', 'terminos', '1', true, '2100-01-01')
$$, '42501', null, 'no se puede inventar la fecha de un consentimiento');

insert into consentimientos (usuario_id, tipo, version, aceptado)
values ('00000000-0000-0000-0000-00000000000b', 'terminos', '1', true);

select is((select count(*) from descubrir_perfiles())::int, 1,
  'Bea descubre a Ana y no se descubre a sí misma');

select is((select semana_inicio from descubrir_perfiles()), '2027-09-13'::date,
  'Descubrir muestra la semana de salida, no el día exacto');

select is((select usuario from descubrir_perfiles()), 'ana_camino',
  'Descubrir devuelve el nombre de usuario');

select ok(pg_get_function_result('public.descubrir_perfiles(int, text, text[], text, text, text[], text[], boolean, text)'::regprocedure) !~ '(origen|motivo|fecha_inicio|alojamiento|etapa| edad )',
  'Descubrir no expone origen, motivo, fecha exacta, alojamiento, etapa ni edad exacta');

update perfiles set ruta_id = 'primitivo' where id = '00000000-0000-0000-0000-00000000000b';
select is((select count(*) from descubrir_perfiles())::int, 1,
  'Descubrir también muestra gente de otras rutas');
update perfiles set ruta_id = 'frances' where id = '00000000-0000-0000-0000-00000000000b';

update perfiles set visible = false where id = '00000000-0000-0000-0000-00000000000b';
select is((select count(*) from descubrir_perfiles())::int, 0,
  'con el perfil propio oculto no se puede mirar a los demás');
update perfiles set visible = true where id = '00000000-0000-0000-0000-00000000000b';

-- ---------------------------------------------------------------------------
-- Dato sensible (RGPD art. 9)
-- ---------------------------------------------------------------------------
select throws_ok($$
  update perfiles set motivo = 'espiritual' where id = '00000000-0000-0000-0000-00000000000b'
$$, '23514', null, 'sin consentimiento no se guarda un motivo religioso');

select lives_ok($$
  insert into consentimientos (usuario_id, tipo, version, aceptado)
  values ('00000000-0000-0000-0000-00000000000b', 'datos_sensibles', '1', true)
$$, 'Bea da su consentimiento explícito');

select lives_ok($$
  update perfiles set motivo = 'espiritual' where id = '00000000-0000-0000-0000-00000000000b'
$$, 'con consentimiento sí se guarda');

select throws_ok($$
  insert into consentimientos (usuario_id, tipo, version, aceptado)
  values ('00000000-0000-0000-0000-00000000000a', 'datos_sensibles', '1', true)
$$, '42501', null, 'Bea no puede registrar consentimientos de Ana');

insert into consentimientos (usuario_id, tipo, version, aceptado)
values ('00000000-0000-0000-0000-00000000000b', 'datos_sensibles', '1', false);

select is((select motivo from perfiles where id = '00000000-0000-0000-0000-00000000000b'), 'desconectar',
  'al retirar el consentimiento se borra el dato sensible');

-- ---------------------------------------------------------------------------
-- Fotos
-- ---------------------------------------------------------------------------
select throws_ok($$
  insert into storage.objects (bucket_id, name)
  values ('fotos', '00000000-0000-0000-0000-00000000000a/intruso.jpg')
$$, '42501', null, 'Bea no puede subir fotos a la carpeta de Ana');

select pg_temp.como('00000000-0000-0000-0000-00000000000a');

select lives_ok($$
  insert into storage.objects (bucket_id, name)
  values ('fotos', '00000000-0000-0000-0000-00000000000a/perfil.jpg')
$$, 'Ana sube su foto a su carpeta');

select is((select descripcion from perfiles where id = '00000000-0000-0000-0000-00000000000a'), '',
  'el intento de Bea de editar el perfil de Ana no tuvo efecto');

select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select is((select count(*) from storage.objects where bucket_id = 'fotos'
           and name like '00000000-0000-0000-0000-00000000000a/%')::int, 0,
  'Bea no puede leer ni firmar enlaces a fotos ajenas');

select pg_temp.como('00000000-0000-0000-0000-00000000000a');

select is((select count(*) from storage.objects where bucket_id = 'fotos'
           and name like '00000000-0000-0000-0000-00000000000a/%')::int, 1,
  'Ana sí ve su propia foto');

update perfiles set visible = false where id = '00000000-0000-0000-0000-00000000000a';

select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select is((select count(*) from descubrir_perfiles())::int, 0,
  'un perfil oculto no aparece en Descubrir');

select pg_temp.como('00000000-0000-0000-0000-00000000000a');
update perfiles set visible = true, fecha_inicio = current_date - 60, dias = 20
  where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select is((select count(*) from descubrir_perfiles())::int, 0,
  'un viaje ya terminado no aparece en Descubrir');

-- ---------------------------------------------------------------------------
-- Sin sesión
-- ---------------------------------------------------------------------------
select pg_temp.sin_sesion();

select throws_ok($$ select * from perfiles $$, '42501', null,
  'sin sesión no se puede leer la tabla de perfiles');

select throws_ok($$ select * from descubrir_perfiles() $$, '42501', null,
  'sin sesión no se puede usar Descubrir');

select throws_ok($$ select exportar_mis_datos() $$, '42501', null,
  'sin sesión no se puede exportar');

select throws_ok($$ select borrar_mi_cuenta() $$, '42501', null,
  'sin sesión no se puede borrar ninguna cuenta');

-- ---------------------------------------------------------------------------
-- Derechos RGPD
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-00000000000b');

select is((select exportar_mis_datos() -> 'perfil' ->> 'usuario'), 'bea_norte',
  'exportar devuelve los datos propios');

select ok((select exportar_mis_datos()::text) !~ 'ana_camino',
  'exportar no incluye datos de otros usuarios');

select lives_ok($$ select borrar_mi_cuenta() $$, 'Bea borra su cuenta');
reset role;

select is((select count(*) from auth.users where id = '00000000-0000-0000-0000-00000000000b')::int, 0,
  'borrar_mi_cuenta elimina la cuenta, y en cascada el perfil y los consentimientos');

select * from finish();
rollback;
