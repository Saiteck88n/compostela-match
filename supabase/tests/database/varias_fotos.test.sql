-- Más fotos en el perfil: cada persona gestiona las suyas y las ve quien ve la principal.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(21);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a5', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b5', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c5', 'mod@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, foto_path)
  values (uid, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances', uid::text || '/cara.jpg');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;
select pg_temp.alta('00000000-0000-0000-0000-0000000000a5', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b5', 'bea');

select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select lives_ok($$ insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000a5', 2, '00000000-0000-0000-0000-0000000000a5/dos.jpg'), ('00000000-0000-0000-0000-0000000000a5', 1, '00000000-0000-0000-0000-0000000000a5/uno.jpg') $$, 'añade las suyas');
select throws_ok($$ insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000a5', 4, '00000000-0000-0000-0000-0000000000a5/cuatro.jpg') $$, '23514', null, 'como mucho 3');
select throws_ok($$ insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000a5', 3, '00000000-0000-0000-0000-0000000000b5/cara.jpg') $$, '23514', null, 'no puede apuntar a ficheros de otra persona');
select throws_ok($$ insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000b5', 1, '00000000-0000-0000-0000-0000000000b5/x.jpg') $$, '42501', null, 'ni añadirlas a otra persona');
select throws_ok($$ update perfil_fotos set foto_path = '00000000-0000-0000-0000-0000000000a5/z.jpg' $$, '42501', null, 'no se cambian: se quitan y se ponen');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000b5}'))::int, 1, 've la principal de quien no tiene más');

select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select string_agg(foto_path, ',' order by orden) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}')),
  '00000000-0000-0000-0000-0000000000a5/cara.jpg' || ',' || '00000000-0000-0000-0000-0000000000a5/uno.jpg' || ',' || '00000000-0000-0000-0000-0000000000a5/dos.jpg', 'las ve en orden quien puede ver la principal');
select is((select count(*) from perfil_fotos)::int, 0, 'pero no lee la tabla de otra persona');
select is_empty($$ delete from perfil_fotos where usuario_id = '00000000-0000-0000-0000-0000000000a5' returning 1 $$, 'ni se las borra');

-- Bloquear u ocultar el perfil también las oculta.
insert into bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-0000000000a5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 0, 'con un bloqueo no se ven');
delete from bloqueos where bloqueador_id = '00000000-0000-0000-0000-0000000000b5';

reset role;
insert into public.bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-0000000000b5');
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 0, 'ni si el bloqueo es al revés');
reset role;
delete from public.bloqueos;
update public.perfiles set visible = false where id = '00000000-0000-0000-0000-0000000000a5';
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 0, 'ni con el perfil oculto');
reset role;
update public.perfiles set visible = true, oculto_por_moderacion = true where id = '00000000-0000-0000-0000-0000000000a5';
select pg_temp.como('00000000-0000-0000-0000-0000000000b5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 0, 'ni con el perfil suspendido');
reset role;
update public.perfiles set oculto_por_moderacion = false where id = '00000000-0000-0000-0000-0000000000a5';

-- Moderación: solo con una denuncia pendiente.
reset role;
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000c5');
select pg_temp.como('00000000-0000-0000-0000-0000000000c5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 0, 'moderación no las ve sin denuncia');
reset role;
insert into public.denuncias (denunciante_id, denunciado_id, motivo) values ('00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-0000000000a5', 'otro');
select pg_temp.como('00000000-0000-0000-0000-0000000000c5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 3, 'con una denuncia pendiente, sí');

select ok(not foto_por_verificar('00000000-0000-0000-0000-0000000000a5/cara.jpg'), 'y no lee ficheros sueltos si no hay nada que verificar');
reset role;
update public.denuncias set estado = 'descartada';
select pg_temp.como('00000000-0000-0000-0000-0000000000c5');
select is((select count(*) from galerias_visibles('{00000000-0000-0000-0000-0000000000a5}'))::int, 0, 'con la denuncia cerrada, ya no');

select pg_temp.como('00000000-0000-0000-0000-0000000000a5');
select is(jsonb_array_length(exportar_mis_datos() -> 'mas_fotos'), 2, 'salen al descargar los datos');
delete from perfil_fotos where orden = 1;
select is((select count(*) from perfil_fotos)::int, 1, 'quita las suyas');

reset role;
select ok(not has_function_privilege('anon', 'public.galerias_visibles(uuid[])', 'execute'), 'sin sesión no se ven');
delete from public.perfiles where id = '00000000-0000-0000-0000-0000000000a5';
select is((select count(*) from public.perfil_fotos)::int, 0, 'se van con el perfil');

select * from finish();
rollback;
