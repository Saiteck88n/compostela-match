-- Gestionar el grupo: ficha, foto, invitar a conexiones y denunciar.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(53);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000a9', 'ana@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000b9', 'bea@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c9', 'carla@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000d9', 'dani@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e9', 'eva@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000f9', 'mod@test.local', 'authenticated', 'authenticated');
insert into moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000f9');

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

select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c9', 'carla');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d9', 'dani');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e9', 'eva');
select pg_temp.alta('00000000-0000-0000-0000-0000000000f9', 'mod');

reset role;
insert into interacciones (de_id, a_id, tipo) values
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9', 'juntos'), ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a9', 'juntos'),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000c9', 'juntos'), ('00000000-0000-0000-0000-0000000000c9', '00000000-0000-0000-0000-0000000000a9', 'juntos'),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000d9', 'juntos'), ('00000000-0000-0000-0000-0000000000d9', '00000000-0000-0000-0000-0000000000a9', 'juntos');

select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select set_config('prueba.g', crear_grupo('Alba', '', 'pie', 'tranquilo', current_date + 21, 3)::text, true);
-- Editar la ficha
select lives_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, '  Los del   alba ', 'Sin prisa', 4) $$, 'Ana cambia la ficha');
select is((select nombre || '|' || descripcion || '|' || plazas from mis_grupos() where id = current_setting('prueba.g')::bigint), 'Los del alba|Sin prisa|4', 'se guarda limpia');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, ' ', '', 4) $$, '23514', null, 'sin nombre no vale');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Alba', '', 11) $$, '23514', null, 'ni con más de 10 plazas');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Mío', '', 4) $$, '42501', null, 'quien no organiza no puede cambiarla');
select throws_ok($$ select poner_foto_grupo(current_setting('prueba.g')::bigint, null) $$, '42501', null, 'ni la foto');
select is((select count(*)::int from conexiones_para_grupo(current_setting('prueba.g')::bigint)), 0, 'ni ver a quién se puede invitar');
select throws_ok($$ select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c9') $$, '42501', null, 'ni invitar');
select throws_ok($$ select * from grupo_invitados $$, '42501', null, 'la tabla no se lee directamente');

-- Invitar
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select is((select string_agg(usuario, ',' order by usuario) from conexiones_para_grupo(current_setting('prueba.g')::bigint)), 'bea,carla,dani', 'Ana ve a sus conexiones, no a Eva');
select throws_ok($$ select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000e9') $$, '42501', null, 'no se invita a quien no es conexión');
select lives_ok($$ select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b9') $$, 'Ana invita a Bea');
select is((select count(*)::int from mis_grupos() mg, jsonb_array_elements(mg.miembros) where mg.id = current_setting('prueba.g')::bigint), 1, 'invitar no mete a nadie en el grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select is((select nombre || '|' || organiza from mis_invitaciones_grupo()), 'Los del alba|ana', 'Bea ve la invitación');
select throws_ok($$ select * from conversacion_grupo(current_setting('prueba.g')::bigint, 50) $$, '42501', null, 'pero aún no ve el chat');
select lives_ok($$ select responder_invitacion_grupo(current_setting('prueba.g')::bigint, true) $$, 'Bea acepta');
select is((select estado from mis_grupos() where id = current_setting('prueba.g')::bigint), 'miembro', 'y entra');
select is((select count(*)::int from mis_invitaciones_grupo()), 0, 'la invitación desaparece');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select throws_ok($$ select responder_invitacion_grupo(current_setting('prueba.g')::bigint, true) $$, '42501', null, 'sin invitación no se entra');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c9');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select lives_ok($$ select responder_invitacion_grupo(current_setting('prueba.g')::bigint, false) $$, 'Carla dice que no');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select ok((select invitada from conexiones_para_grupo(current_setting('prueba.g')::bigint) where usuario = 'carla'), 'Ana solo ve que está invitada');
select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000c9');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select is((select count(*)::int from mis_invitaciones_grupo()), 0, 'y no puede insistir');

-- Una invitación caduca a los 30 días sin que quien invitó lo note.
reset role;
update grupo_invitados set creado_en = now() - interval '31 days', rechazada = false where usuario_id = '00000000-0000-0000-0000-0000000000c9';
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select is((select count(*)::int from mis_invitaciones_grupo()), 0, 'a los 30 días caduca');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select ok((select invitada from conexiones_para_grupo(current_setting('prueba.g')::bigint) where usuario = 'carla'), 'y Ana la ve igual que un no');

-- Un bloqueo con alguien de dentro: no se ve la invitación ni se revela.
reset role;
insert into bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000d9', '00000000-0000-0000-0000-0000000000b9');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select lives_ok($$ select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000d9') $$, 'invitar a Dani no da error');
select pg_temp.como('00000000-0000-0000-0000-0000000000d9');
select is((select count(*)::int from mis_invitaciones_grupo()), 0, 'Dani no la ve');
select throws_ok($$ select responder_invitacion_grupo(current_setting('prueba.g')::bigint, true) $$, '42501', null, 'ni puede entrar');

-- Plazas
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select lives_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Alba', '', 2) $$, 'tantas plazas como integrantes sí');
reset role;
delete from bloqueos;
select pg_temp.como('00000000-0000-0000-0000-0000000000d9');
select throws_ok($$ select responder_invitacion_grupo(current_setting('prueba.g')::bigint, true) $$, 'P0001', null, 'con el grupo lleno no se entra');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select editar_grupo(current_setting('prueba.g')::bigint, 'Alba', '', 3);
select pg_temp.como('00000000-0000-0000-0000-0000000000d9');
select responder_invitacion_grupo(current_setting('prueba.g')::bigint, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select throws_ok($$ select editar_grupo(current_setting('prueba.g')::bigint, 'Alba', '', 2) $$, 'P0001', null, 'menos plazas que integrantes no');

-- Foto
select throws_ok($$ select poner_foto_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000a9/grupo-uno.jpg') $$, '23514', null, 'la foto tiene que existir');
reset role;
insert into storage.objects (bucket_id, name, owner_id) values
  ('fotos', '00000000-0000-0000-0000-0000000000a9/grupo-uno.jpg', '00000000-0000-0000-0000-0000000000a9'),
  ('fotos', '00000000-0000-0000-0000-0000000000b9/grupo-dos.jpg', '00000000-0000-0000-0000-0000000000b9');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select throws_ok($$ select poner_foto_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b9/grupo-dos.jpg') $$, '23514', null, 'y ser de quien organiza');
select lives_ok($$ select poner_foto_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000a9/grupo-uno.jpg') $$, 'Ana pone la foto');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select is((select foto_path from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), '00000000-0000-0000-0000-0000000000a9/grupo-uno.jpg', 'un miembro la ve');
select ok((select con_foto and foto_path is null from mis_grupos() where id = current_setting('prueba.g')::bigint), 'sin recibir la ruta del fichero');
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 0, 'quien no está en el grupo no la ve');
select pg_temp.como('00000000-0000-0000-0000-0000000000f9');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 0, 'moderación tampoco, sin denuncia');

-- Denunciar la ficha
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
select throws_ok($$ select denunciar_grupo(current_setting('prueba.g')::bigint, 'otro') $$, '42501', null, 'solo denuncian los miembros');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select throws_ok($$ select denunciar_grupo(current_setting('prueba.g')::bigint, 'otro') $$, '42501', null, 'y no quien organiza');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select lives_ok($$ select denunciar_grupo(current_setting('prueba.g')::bigint, 'contenido_sexual', 'La foto') $$, 'Bea denuncia el grupo');
select pg_temp.como('00000000-0000-0000-0000-0000000000f9');
select is((select usuario || '|' || texto_denunciado from denuncias_pendientes() where grupo_id = current_setting('prueba.g')::bigint), 'ana|Alba', 'llega a moderación con el grupo');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 1, 'y ahora sí ve la foto');

-- Con quien organiza oculto o bloqueado, la foto no se ve.
reset role;
insert into bloqueos (bloqueador_id, bloqueado_id) values ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a9');
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 0, 'Bea bloquea a Ana y deja de ver la foto');
reset role;
delete from bloqueos;
update perfiles set visible = false where id = '00000000-0000-0000-0000-0000000000a9';
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 0, 'con Ana oculta tampoco');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select throws_ok($$ select poner_foto_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000a9/grupo-uno.jpg') $$, '42501', null, 'oculta no puede poner foto');
select lives_ok($$ select poner_foto_grupo(current_setting('prueba.g')::bigint, null) $$, 'pero sí quitarla');
reset role;
update perfiles set visible = true where id = '00000000-0000-0000-0000-0000000000a9';
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select poner_foto_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000a9/grupo-uno.jpg');

-- Sacar a alguien y volver a invitarle
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select quitar_miembro(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000d9');
select pg_temp.como('00000000-0000-0000-0000-0000000000d9');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 0, 'a quien sacan deja de ver la foto');
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
select ok((select not invitada from conexiones_para_grupo(current_setting('prueba.g')::bigint) where usuario = 'dani'), 'Ana puede volver a invitarle');
select invitar_a_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000d9');

-- Traspaso: ni la foto ni las invitaciones del anterior valen.
select salir_grupo(current_setting('prueba.g')::bigint);
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select ok((select soy_creador and not con_foto from mis_grupos() where id = current_setting('prueba.g')::bigint), 'Bea organiza y la foto de Ana ya no está');
select pg_temp.como('00000000-0000-0000-0000-0000000000d9');
select is((select count(*)::int from mis_invitaciones_grupo()), 0, 'la invitación de Ana ya no vale');
select is(jsonb_array_length(exportar_mis_datos() -> 'invitaciones_grupo_recibidas'), 1, 'pero sale en la descarga de datos');

-- La foto de Bea no puede salir en la denuncia contra Ana.
select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select poner_foto_grupo(current_setting('prueba.g')::bigint, '00000000-0000-0000-0000-0000000000b9/grupo-dos.jpg');
select pg_temp.como('00000000-0000-0000-0000-0000000000f9');
select is((select count(*)::int from fotos_grupos_visibles(array[current_setting('prueba.g')::bigint])), 0, 'moderación no ve la foto de quien no fue denunciada');
select ok((select con_foto from denuncias_pendientes() where grupo_id = current_setting('prueba.g')::bigint), 'y sabe que la denunciada ya no está');

select * from finish();
rollback;
