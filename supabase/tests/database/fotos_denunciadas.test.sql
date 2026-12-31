-- Fotos sexuales o violentas: la primera denuncia fiable las oculta hasta que se
-- revise. Sin abusos: ni cuentas nuevas, ni en cadena, ni quien ya mintió.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(60);

insert into auth.users (id, email, aud, role, created_at)
select ('00000000-0000-0000-0000-0000000000' || x)::uuid, x || '@test.local', 'authenticated', 'authenticated',
       now() - case when x = 'd6' then interval '1 hour' else interval '9 days' end
from unnest(array['a6', 'b6', 'c6', 'd6', 'e6', 'f6', '16']) x;
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-000000000016');

create or replace function pg_temp.id(x text) returns uuid language sql as $$ select ('00000000-0000-0000-0000-0000000000' || x)::uuid $$;
create or replace function pg_temp.como(x text) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000' || x, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(x text, nombre text) returns void language plpgsql as $$
declare u uuid := ('00000000-0000-0000-0000-0000000000' || x)::uuid;
begin
  perform pg_temp.como(x);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, foto_path)
  values (u, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances', u::text || '/cara.jpg');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (u, 'terminos', '1', true);
end;
$$;
create or replace function pg_temp.denuncia(de text, a text, m text) returns void language plpgsql as $$
begin
  perform pg_temp.como(de);
  insert into public.denuncias (denunciante_id, denunciado_id, motivo)
  values (('00000000-0000-0000-0000-0000000000' || de)::uuid, ('00000000-0000-0000-0000-0000000000' || a)::uuid, m);
end;
$$;
-- Cuántas fotos de `a` ve `de`.
create or replace function pg_temp.ve(de text, a text) returns int language plpgsql as $$
begin
  perform pg_temp.como(de);
  return (select count(*) from public.galerias_visibles(array[('00000000-0000-0000-0000-0000000000' || a)::uuid]));
end;
$$;
create or replace function pg_temp.resolver(a text, estado text) returns void language plpgsql as $$
declare n bigint;
begin
  reset role;
  select d.id into n from public.denuncias d
  where d.denunciado_id = ('00000000-0000-0000-0000-0000000000' || a)::uuid and d.estado = 'pendiente' order by d.id limit 1;
  perform pg_temp.como('16');
  perform public.moderar_denuncia(n, estado, false);
end;
$$;
select pg_temp.alta('a6', 'ana');
select pg_temp.alta('b6', 'bea');
select pg_temp.alta('c6', 'carla');
select pg_temp.alta('d6', 'nueva');
select pg_temp.alta('e6', 'eva');
select pg_temp.alta('f6', 'fina');
select pg_temp.como('a6');
insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000a6', 1, '00000000-0000-0000-0000-0000000000a6/uno.jpg');

reset role;
insert into storage.objects (bucket_id, name)
select 'fotos', foto_path from public.perfiles where foto_path is not null union select 'fotos', foto_path from public.perfil_fotos;
select is(pg_temp.ve('c6', 'a6'), 2, 'antes de denunciar se ven');

-- Lo que no oculta.
select pg_temp.denuncia('d6', 'a6', 'contenido_sexual');
select is(pg_temp.ve('c6', 'a6'), 2, 'una cuenta recién creada no las oculta');
select pg_temp.denuncia('e6', 'a6', 'spam');
select is(pg_temp.ve('c6', 'a6'), 2, 'otro motivo tampoco');
reset role;
delete from public.denuncias;

-- La primera denuncia fiable, sí.
select pg_temp.denuncia('b6', 'a6', 'contenido_sexual');
select is(pg_temp.ve('c6', 'a6'), 0, 'la primera denuncia fiable oculta todas sus fotos');
select is((select count(*) from fotos_visibles(array[pg_temp.id('a6')]))::int, 0, 'también la principal suelta');
select is(pg_temp.ve('16', 'a6'), 2, 'moderación las sigue viendo');
select is((select fotos_ocultas from denuncias_pendientes()), true, 'y la cola dice que están ocultas');
reset role;
select is((select oculto_por_moderacion from perfiles where id = pg_temp.id('a6')), false, 'el perfil no se oculta');
reset role;
insert into storage.objects (bucket_id, name) values ('fotos', '00000000-0000-0000-0000-0000000000a6/otra.jpg');
select pg_temp.como('a6');
update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a6/otra.jpg' where id = '00000000-0000-0000-0000-0000000000a6';
select is(pg_temp.ve('c6', 'a6'), 0, 'volver a subirla no la enseña');
select is(pg_temp.ve('16', 'a6'), 3, 'moderación ve la nueva y las que había al denunciar');
select pg_temp.como('a6');
select throws_ok($$ select * from public.fotos_denunciadas $$, '42501', null, 'nadie lee qué fotos se han denunciado');

-- Descartada: vuelven, y esa persona ya no puede ocultárselas otra vez.
select pg_temp.resolver('a6', 'descartada');
select is(pg_temp.ve('c6', 'a6'), 2, 'al descartar vuelven a verse');

select pg_temp.denuncia('b6', 'a6', 'contenido_sexual');
select is(pg_temp.ve('c6', 'a6'), 2, 'quien denunció en falso a esa persona no lo repite');
select pg_temp.resolver('a6', 'descartada');
select pg_temp.denuncia('b6', 'e6', 'contenido_sexual');
select is(pg_temp.ve('c6', 'e6'), 1, 'ni a otra, con dos denuncias falsas');

-- Las que moderación dio por buenas no las oculta otra cuenta: solo van a la cola.
select pg_temp.denuncia('f6', 'a6', 'contenido_sexual');
select is(pg_temp.ve('c6', 'a6'), 2, 'fotos ya revisadas no se vuelven a ocultar con otra cuenta');
select pg_temp.como('16');
select is((select count(*) from denuncias_pendientes() where denunciado_id = pg_temp.id('a6') and fotos_denunciadas and not fotos_ocultas)::int, 1, 'pero la denuncia llega a moderación');
reset role;
delete from public.denuncias where denunciante_id = pg_temp.id('f6');

-- Confirmada: se quitan las denunciadas.
insert into storage.objects (bucket_id, name) values ('fotos', '00000000-0000-0000-0000-0000000000a6/mala.jpg'), ('fotos', '00000000-0000-0000-0000-0000000000a6/despues.jpg');
select pg_temp.como('a6');
update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a6/mala.jpg' where id = '00000000-0000-0000-0000-0000000000a6';
select pg_temp.denuncia('c6', 'a6', 'contenido_sexual');
select is(pg_temp.ve('f6', 'a6'), 0, 'otra persona fiable sí oculta una nueva');
select pg_temp.como('a6');
insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000a6', 2, '00000000-0000-0000-0000-0000000000a6/despues.jpg');
select pg_temp.resolver('a6', 'confirmada');
reset role;
select is((select foto_path from perfiles where id = pg_temp.id('a6')), null, 'al confirmar se quita la principal');
select is((select string_agg(foto_path, ',') from perfil_fotos where usuario_id = pg_temp.id('a6')), '00000000-0000-0000-0000-0000000000a6/despues.jpg', 'y las demás denunciadas, no la que subió después');
select pg_temp.como('a6');
select throws_ok($$ update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a6/mala.jpg' where id = '00000000-0000-0000-0000-0000000000a6' $$, '42501', null, 'no puede volver a poner la que se retiró');
select throws_ok($$ insert into perfil_fotos (usuario_id, orden, foto_path) values ('00000000-0000-0000-0000-0000000000a6', 1, '00000000-0000-0000-0000-0000000000a6/uno.jpg') $$, '42501', null, 'ni como foto adicional');
select is((select count(*) from fotos_por_borrar())::int, 0, 'ni ve la lista de ficheros por borrar');
select ok(not foto_retirada('00000000-0000-0000-0000-0000000000a6/uno.jpg'), 'ni la puede consultar');
select lives_ok($$ update perfiles set foto_path = '00000000-0000-0000-0000-0000000000a6/buena.jpg' where id = '00000000-0000-0000-0000-0000000000a6' $$, 'pero sí poner una nueva');
select is(pg_temp.ve('f6', 'a6'), 2, 'que se ve');
select pg_temp.como('16');
select is((select string_agg(x, ',' order by x) from fotos_por_borrar() x), '00000000-0000-0000-0000-0000000000a6/mala.jpg,00000000-0000-0000-0000-0000000000a6/uno.jpg', 'moderación borra solo los ficheros retirados');
select ok(not foto_retirada('00000000-0000-0000-0000-0000000000a6/buena.jpg') and not foto_retirada('00000000-0000-0000-0000-0000000000a6/despues.jpg'), 'y no puede tocar los demás');
-- Resolver dos veces no quita las nuevas.
reset role;
select set_config('prueba.d6', (select max(id)::text from denuncias where estado = 'confirmada'), true);
select pg_temp.como('16');
select throws_ok($$ select moderar_denuncia(current_setting('prueba.d6')::bigint, 'confirmada') $$, 'P0002', null, 'una denuncia resuelta no se vuelve a resolver');
reset role;
select ok((select foto_path is not null from perfiles where id = pg_temp.id('a6')), 'y la foto nueva sigue');
select is((select oculto_por_moderacion from perfiles where id = pg_temp.id('a6')), false, 'sin suspender si no se pide');

-- Límite: dos al día.
select pg_temp.denuncia('c6', 'b6', 'contenido_sexual');
select is(pg_temp.ve('f6', 'b6'), 0, 'la segunda del día oculta');
select pg_temp.denuncia('c6', 'f6', 'contenido_sexual');
select is(pg_temp.ve('b6', 'f6'), 1, 'la tercera ya no');
reset role;
select is((select count(*) from denuncias where denunciante_id = pg_temp.id('c6'))::int, 3, 'pero queda para moderación');

-- La que no oculta también guarda la prueba, y al confirmar se quita.
select is((select count(*) from fotos_denunciadas where denunciado_id = pg_temp.id('f6') and not oculta)::int, 1, 'y con la foto apuntada');
select pg_temp.resolver('f6', 'confirmada');
reset role;
select is((select foto_path from perfiles where id = pg_temp.id('f6')), null, 'que se quita si se confirma');
update public.perfiles set foto_path = id::text || '/nueva.jpg' where id = pg_temp.id('f6');

-- Con otra denuncia abierta, denunciar las fotos las añade.
delete from public.denuncias;
select pg_temp.denuncia('f6', 'e6', 'spam');
select denunciar_perfil(pg_temp.id('e6'), 'contenido_sexual', 'mira la foto');
select is(pg_temp.ve('b6', 'e6'), 0, 'con otra denuncia abierta, también se ocultan');
select pg_temp.como('f6');
select throws_ok($$ select denunciar_perfil(pg_temp.id('e6'), 'contenido_sexual') $$, '23505', null, 'repetirla no suma');

-- Si la cambia antes de la revisión, descartar no cuenta como denuncia falsa.
select pg_temp.como('e6');
update perfiles set foto_path = '00000000-0000-0000-0000-0000000000e6/limpia.jpg' where id = '00000000-0000-0000-0000-0000000000e6';
reset role;
set local storage.allow_delete_query = 'true';
delete from storage.objects where name = '00000000-0000-0000-0000-0000000000e6/cara.jpg';
select pg_temp.como('16');
select is((select fotos_faltan from denuncias_pendientes()), 1, 'la cola avisa de que la denunciada ya no está');
select pg_temp.resolver('e6', 'descartada');
reset role;
select ok(puede_retener_fotos(pg_temp.id('f6'), pg_temp.id('e6')), 'y quien denunció puede volver a hacerlo');
insert into fotos_denunciadas (denuncia_id, denunciante_id, denunciado_id, ambito, rutas, oculta, estado, creado_en, revisado_en)
select denuncia_id, denunciante_id, denunciado_id, ambito, rutas, oculta, estado, now() - interval '2 days', now() from fotos_denunciadas
where denunciado_id = pg_temp.id('e6') and estado = 'sin_prueba';
select ok(not puede_retener_fotos(pg_temp.id('f6'), pg_temp.id('e6')), 'una vez más, no siempre');
select ok(puede_retener_fotos(pg_temp.id('f6'), pg_temp.id('b6')), 'a otra persona, sí');
-- Una foto revisada no se vuelve a ocultar, salvo que el fichero sea otro con ese nombre.
delete from public.denuncias;
delete from public.fotos_denunciadas;
insert into storage.objects (bucket_id, name) values ('fotos', pg_temp.id('b6')::text || '/revisada.jpg');
update public.perfiles set foto_path = pg_temp.id('b6')::text || '/revisada.jpg' where id = pg_temp.id('b6');
select pg_temp.denuncia('a6', 'b6', 'contenido_sexual');
select pg_temp.resolver('b6', 'descartada');
select pg_temp.denuncia('e6', 'b6', 'contenido_sexual');
select is(pg_temp.ve('f6', 'b6'), 1, 'la que ya se revisó no se vuelve a ocultar');
reset role;
delete from public.denuncias where denunciante_id = pg_temp.id('e6');
update storage.objects set created_at = now() + interval '1 second' where name = pg_temp.id('b6')::text || '/revisada.jpg';
select pg_temp.denuncia('e6', 'b6', 'contenido_sexual');
select is(pg_temp.ve('f6', 'b6'), 0, 'si subió otra con el mismo nombre, sí');
select pg_temp.como('16');
select is((select fotos_faltan from denuncias_pendientes()), 1, 'y la cola avisa de que ha cambiado');
select pg_temp.resolver('b6', 'descartada');
reset role;
select is((select estado from fotos_denunciadas where denunciante_id = pg_temp.id('e6')), 'sin_prueba', 'descartarla no cuenta como denuncia falsa');
-- La limpieza diaria borra las que no se retiraron, al año.
update public.fotos_denunciadas set revisado_en = now() - interval '366 days' where estado = 'descartada';
select purgar_mensajes_antiguos();
select is((select array_agg(estado) from fotos_denunciadas), array['sin_prueba'], 'al año se borran las descartadas');
delete from public.fotos_denunciadas;
-- Tres sin revisar a la vez como mucho.
delete from public.denuncias;
insert into public.denuncias (denunciante_id, denunciado_id, motivo) values (pg_temp.id('b6'), pg_temp.id('c6'), 'spam');
insert into fotos_denunciadas (denuncia_id, denunciante_id, denunciado_id, ambito, rutas, oculta, creado_en)
select d.id, pg_temp.id('f6'), pg_temp.id('c6'), 'perfil', '{x}', true, now() - interval '3 days' from public.denuncias d, generate_series(1, 3);
select ok(not puede_retener_fotos(pg_temp.id('f6'), pg_temp.id('b6')), 'con tres sin revisar, ya no oculta más');

-- Si quien denunció borra su cuenta, sigue oculta y a la espera, sin su nombre.
delete from public.denuncias;
insert into auth.users (id, email, aud, role, created_at) values (pg_temp.id('26'), 'g@test.local', 'authenticated', 'authenticated', now() - interval '9 days');
select pg_temp.alta('26', 'gala');
select pg_temp.denuncia('26', 'e6', 'contenido_sexual');
select pg_temp.denuncia('26', 'b6', 'spam');
reset role;
delete from auth.users where id = pg_temp.id('26');
select is(pg_temp.ve('b6', 'e6'), 0, 'si quien denunció borra su cuenta, siguen ocultas');
reset role;
select is((select string_agg(denunciado_id::text || coalesce(denunciante_id::text, '-'), ',') from denuncias), pg_temp.id('e6')::text || '-', 'queda solo esa denuncia, sin su nombre');

-- Mensajes: denunciar uno no toca las fotos.
delete from public.denuncias;
insert into public.interacciones (de_id, a_id, tipo) values
  (pg_temp.id('e6'), pg_temp.id('f6'), 'juntos'), (pg_temp.id('f6'), pg_temp.id('e6'), 'juntos');
insert into public.mensajes (de_id, a_id, texto) values (pg_temp.id('e6'), pg_temp.id('f6'), 'mensaje feo');
select set_config('prueba.m6', (select max(id)::text from public.mensajes), true);
select pg_temp.como('f6');
select denunciar_mensaje(current_setting('prueba.m6')::bigint, 'contenido_sexual');
select is(pg_temp.ve('b6', 'e6'), 1, 'denunciar un mensaje no oculta las fotos');

-- Grupos: solo la foto del grupo.
reset role;
delete from public.denuncias;
insert into public.grupos (creador_id, nombre, modo, ritmo, ruta_id, fecha_inicio, plazas, foto_path)
values (pg_temp.id('e6'), 'Alba', 'pie', 'moderado', 'frances', current_date + 5, 6, pg_temp.id('e6')::text || '/grupo-1.jpg');
select set_config('prueba.g6', (select max(id)::text from public.grupos), true);
-- La misma foto, también como adicional del perfil.
insert into public.perfil_fotos (usuario_id, orden, foto_path) values (pg_temp.id('e6'), 1, pg_temp.id('e6')::text || '/grupo-1.jpg');
insert into public.grupo_miembros (grupo_id, usuario_id, estado)
select current_setting('prueba.g6')::bigint, pg_temp.id(x), 'miembro' from unnest(array['e6', 'f6', 'c6']) x
on conflict do nothing;
select pg_temp.como('c6');
select is((select count(*) from fotos_grupos_visibles(array[current_setting('prueba.g6')::bigint]))::int, 1, 'sus miembros ven la foto del grupo');
-- Con una denuncia ya abierta por otro motivo, también oculta.
select pg_temp.denuncia('f6', 'e6', 'spam');
select denunciar_grupo(current_setting('prueba.g6')::bigint, 'contenido_sexual');
select pg_temp.como('c6');
select is((select count(*) from fotos_grupos_visibles(array[current_setting('prueba.g6')::bigint]))::int, 0, 'denunciar el grupo oculta su foto');
select is(pg_temp.ve('b6', 'e6'), 2, 'y no las del perfil de quien organiza');
select pg_temp.como('e6');
select is((select count(*) from fotos_grupos_visibles(array[current_setting('prueba.g6')::bigint]))::int, 1, 'quien organiza ve la suya');
select pg_temp.como('16');
select is((select count(*) from fotos_grupos_visibles(array[current_setting('prueba.g6')::bigint]))::int, 1, 'y moderación también');
-- Un segundo grupo de la misma persona no destapa el primero.
reset role;
insert into public.grupos (creador_id, nombre, modo, ritmo, ruta_id, fecha_inicio, plazas, foto_path)
values (pg_temp.id('e6'), 'Beta', 'pie', 'moderado', 'frances', current_date + 5, 6, pg_temp.id('e6')::text || '/grupo-2.jpg');
select set_config('prueba.h6', (select max(id)::text from public.grupos), true);
insert into public.grupo_miembros (grupo_id, usuario_id, estado)
select current_setting('prueba.h6')::bigint, pg_temp.id(x), 'miembro' from unnest(array['e6', 'f6', 'c6']) x on conflict do nothing;
select pg_temp.como('f6');
select denunciar_grupo(current_setting('prueba.h6')::bigint, 'contenido_sexual');
select pg_temp.como('c6');
select is((select count(*) from fotos_grupos_visibles(array[current_setting('prueba.g6')::bigint, current_setting('prueba.h6')::bigint]))::int, 0, 'denunciar otro grupo suyo no destapa el primero');
select pg_temp.resolver('e6', 'confirmada');
reset role;
select is((select foto_path from grupos where id = current_setting('prueba.g6')::bigint), null, 'al confirmar se quita la foto del grupo');
select is((select foto_path is not null from perfiles where id = pg_temp.id('e6')), true, 'y la del perfil se queda');
select is((select count(*) from perfil_fotos where usuario_id = pg_temp.id('e6'))::int, 0, 'pero la retirada se quita también de ahí');
select ok(not has_function_privilege('authenticated', 'public.puede_retener_fotos(uuid, uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.fotos_retenidas(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'public.anotar_fotos_denunciadas(bigint, uuid, uuid, bigint)', 'execute')
  and not has_function_privilege('authenticated', 'public.resolver_fotos_denunciadas(bigint, text)', 'execute')
  and not has_function_privilege('anon', 'public.denunciar_perfil(uuid, text, text)', 'execute'), 'las comprobaciones internas no se llaman desde la app');

select * from finish();
rollback;
