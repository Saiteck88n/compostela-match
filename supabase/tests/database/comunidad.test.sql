-- Tests de bloqueos, denuncias, moderación y fecha de nacimiento.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(30);

-- Usuarios: Ana, Bea, Carla, Dani y Mía (moderadora).
insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a1', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b1', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c1', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d1', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e1', 'mia@test.local', 'authenticated', 'authenticated');
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000e1');
-- Cuentas con antigüedad: la denuncia de «posible menor» solo oculta al momento
-- si quien denuncia no acaba de crear la cuenta.
update auth.users set created_at = now() - interval '3 days' where email like '%@test.local';

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

-- Cada usuario crea su perfil (con fecha de nacimiento) y acepta los términos.
create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id)
  values (uid, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;

select pg_temp.alta('00000000-0000-0000-0000-0000000000a1', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b1', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c1', 'carla');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d1', 'dani');

-- Contacto previo (las denuncias solo ocultan si quien denuncia ha coincidido
-- con esa persona): Dani y Bea han pasado de los demás en Descubre.
reset role;
insert into public.interacciones (de_id, a_id, tipo) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1', 'pasar'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000b1', 'pasar'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'pasar'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 'pasar');

-- ---------------------------------------------------------------------------
-- Fecha de nacimiento
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000a1');

select is((select edad from perfiles where id = '00000000-0000-0000-0000-0000000000a1'), 30::smallint,
  'la edad la calcula el servidor a partir de la fecha de nacimiento');

update perfiles set edad = 50 where id = '00000000-0000-0000-0000-0000000000a1';
select is((select edad from perfiles where id = '00000000-0000-0000-0000-0000000000a1'), 30::smallint,
  'con fecha de nacimiento no se puede inventar la edad');

select throws_ok($$
  update perfiles set fecha_nacimiento = current_date - interval '17 years'
  where id = '00000000-0000-0000-0000-0000000000a1'
$$, '23514', null, 'una fecha de nacimiento de menor se rechaza');

select throws_ok($$
  update perfiles set oculto_por_moderacion = false where id = '00000000-0000-0000-0000-0000000000a1'
$$, '42501', null, 'nadie puede quitarse una ocultación por moderación');

-- ---------------------------------------------------------------------------
-- Bloqueos
-- ---------------------------------------------------------------------------
select is((select count(*) from descubrir_perfiles())::int, 3, 'Ana ve a Bea, Carla y Dani');

select lives_ok($$
  insert into bloqueos (bloqueador_id, bloqueado_id)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b1')
$$, 'Ana bloquea a Bea');

select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000b1')::int, 0,
  'Ana ya no ve a Bea');

select throws_ok($$
  insert into bloqueos (bloqueador_id, bloqueado_id)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1')
$$, '42501', null, 'Ana no puede crear bloqueos en nombre de otra persona');

select throws_ok($$
  insert into bloqueos (bloqueador_id, bloqueado_id)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a1')
$$, '23514', null, 'nadie se bloquea a sí mismo');

select pg_temp.como('00000000-0000-0000-0000-0000000000b1');

select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000a1')::int, 0,
  'el bloqueo funciona en los dos sentidos: Bea tampoco ve a Ana');

select is_empty($$ select 1 from bloqueos $$, 'Bea no puede ver quién la ha bloqueado');

select pg_temp.como('00000000-0000-0000-0000-0000000000a1');

delete from bloqueos where bloqueado_id = '00000000-0000-0000-0000-0000000000b1';
select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000b1')::int, 1,
  'al desbloquear vuelve a aparecer');

-- ---------------------------------------------------------------------------
-- Denuncias
-- ---------------------------------------------------------------------------
select lives_ok($$
  insert into denuncias (denunciante_id, denunciado_id, motivo, detalle)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000d1', 'spam', 'Anuncios')
$$, 'Ana denuncia a Dani por spam');

select throws_ok($$
  insert into denuncias (denunciante_id, denunciado_id, motivo)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000d1', 'acoso')
$$, '23505', null, 'repetir una denuncia abierta no suma');

select throws_ok($$
  insert into denuncias (denunciante_id, denunciado_id, motivo, estado)
  values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', 'spam', 'confirmada')
$$, '42501', null, 'el denunciante no puede fijar el estado de la denuncia');

select throws_ok($$
  insert into denuncias (denunciante_id, denunciado_id, motivo)
  values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1', 'spam')
$$, '42501', null, 'no se puede denunciar en nombre de otra persona');

select throws_ok($$
  update denuncias set estado = 'descartada'
$$, '42501', null, 'el denunciante no puede cambiar el estado');

select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000d1')::int, 1,
  'una sola denuncia de spam no oculta a nadie');

select pg_temp.como('00000000-0000-0000-0000-0000000000b1');
insert into denuncias (denunciante_id, denunciado_id, motivo)
values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000d1', 'acoso');
select pg_temp.como('00000000-0000-0000-0000-0000000000c1');
insert into denuncias (denunciante_id, denunciado_id, motivo)
values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000d1', 'acoso');

select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000d1')::int, 0,
  'tres personas distintas denunciando: el perfil se oculta de forma preventiva');

select lives_ok($$
  insert into denuncias (denunciante_id, denunciado_id, motivo, detalle)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 'menor', 'Dice que tiene 15')
$$, 'Carla denuncia a Bea como posible menor');

select is((select count(*) from descubrir_perfiles() where id = '00000000-0000-0000-0000-0000000000b1')::int, 0,
  'una denuncia de posible menor oculta el perfil al instante');

select is((select count(*) from denuncias)::int, 2, 'cada uno solo ve sus propias denuncias');

select is((select count(*) from denuncias_pendientes())::int, 0, 'la cola de moderación no es para usuarios normales');

select throws_ok($$ select moderar_denuncia(1, 'descartada') $$, '42501', null,
  'un usuario normal no puede moderar');

select throws_ok($$ insert into moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000c1') $$,
  '42501', null, 'nadie puede nombrarse moderador');

-- ---------------------------------------------------------------------------
-- Moderación
-- ---------------------------------------------------------------------------
select pg_temp.como('00000000-0000-0000-0000-0000000000e1');

select is((select count(*) from denuncias_pendientes())::int, 4, 'la moderadora ve las 4 denuncias abiertas');

select is((select motivo from denuncias_pendientes() limit 1), 'menor', 'las de posible menor salen primero');

select lives_ok($$
  select moderar_denuncia(d.id, 'descartada')
  from denuncias_pendientes() d where d.motivo = 'menor'
$$, 'la moderadora descarta la denuncia de menor tras revisar');

reset role;
select is((select oculto_por_moderacion from perfiles where id = '00000000-0000-0000-0000-0000000000b1'), false,
  'al descartar la única denuncia, el perfil vuelve a ser visible');

-- ---------------------------------------------------------------------------
-- Límite de denuncias: como mucho 10 al día por persona
-- ---------------------------------------------------------------------------
-- Preparación (como administrador): Carla ya ha enviado 10 hoy; se cierran
-- para que la regla de "una abierta por pareja" no interfiera.
reset role;
delete from denuncias where denunciante_id = '00000000-0000-0000-0000-0000000000c1';
do $$
begin
  for i in 1..10 loop
    insert into public.denuncias (denunciante_id, denunciado_id, motivo)
    values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 'otro');
    update public.denuncias set estado = 'descartada'
    where denunciante_id = '00000000-0000-0000-0000-0000000000c1' and estado = 'pendiente';
  end loop;
end $$;

select pg_temp.como('00000000-0000-0000-0000-0000000000c1');

select throws_ok($$
  insert into denuncias (denunciante_id, denunciado_id, motivo)
  values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000a1', 'acoso')
$$, 'P0001', null, 'la denuncia número 11 del día se rechaza (anti-abuso)');

select * from finish();
rollback;
