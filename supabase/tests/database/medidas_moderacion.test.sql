-- Explicar cada medida de moderación y poder reclamar.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(46);

create or replace function pg_temp.id(x text) returns uuid language sql immutable as $$
  select ('00000000-0000-0000-0000-0000000000' || x)::uuid;
$$;
insert into auth.users (id, email, aud, role, created_at)
select pg_temp.id(x), x || '@medidas.test', 'authenticated', 'authenticated', now() - interval '9 days'
from unnest(array['a8', 'b8', 'c8', 'd8', 'e8']) x;
insert into moderadores (usuario_id) values (pg_temp.id('a8')), (pg_temp.id('b8'));

create or replace function pg_temp.como(x text) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', pg_temp.id(x), 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(x text) returns void language plpgsql as $$
begin
  perform pg_temp.como(x);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id)
  values (pg_temp.id(x), 'persona_' || x, 30, current_date - interval '30 years' - interval '10 days', 'frances');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (pg_temp.id(x), 'terminos', '1', true);
end;
$$;
create or replace function pg_temp.oculto(x text) returns boolean language sql security definer as $$
  select oculto_por_moderacion from public.perfiles where id = pg_temp.id(x);
$$;
create or replace function pg_temp.abierta(x text) returns bigint language sql security definer as $$
  select max(id) from public.denuncias where denunciado_id = pg_temp.id(x) and estado = 'pendiente';
$$;
create or replace function pg_temp.medida(x text) returns bigint language sql security definer as $$
  select max(id) from public.medidas_moderacion where usuario_id = pg_temp.id(x);
$$;
select pg_temp.alta('c8'); select pg_temp.alta('d8'); select pg_temp.alta('e8');
reset role;
insert into interacciones (de_id, a_id, tipo) values (pg_temp.id('c8'), pg_temp.id('d8'), 'pasar'), (pg_temp.id('e8'), pg_temp.id('d8'), 'pasar');

-- Posible menor: se oculta y se explica.
reset role;
alter table perfiles disable trigger user;
update perfiles set actualizado_en = '2020-01-01' where id = pg_temp.id('d8');
alter table perfiles enable trigger user;
select pg_temp.como('c8');
select denunciar_perfil(pg_temp.id('d8'), 'menor', 'secreto de quien denuncia');
select ok(pg_temp.oculto('d8'), 'queda oculto');
reset role;
select is((select actualizado_en::date from perfiles where id = pg_temp.id('d8')), '2020-01-01'::date, 'sin que la fecha del perfil diga a qué hora');
select pg_temp.como('c8');
select is((select count(*)::int from mis_medidas()), 0, 'quien denuncia no ve la medida');
select is((select estado from mis_denuncias()), 'pendiente', 'pero sí que su denuncia está por revisar');
select pg_temp.como('d8');
select results_eq($$ select tipo, motivo, estado, recurso_estado from mis_medidas() $$,
  $$ values ('perfil', 'menor', 'provisional', null::text) $$, 'quien queda oculto sabe qué y por qué');
select ok((select to_jsonb(m)::text from mis_medidas() m) !~ 'secreto|c8', 'sin saber quién ni qué dijo');
select is((select count(*)::int from mis_denuncias()), 0, 'ni ve las denuncias recibidas');
select throws_ok(format('select reclamar_medida(%s, %L)', pg_temp.medida('d8'), '  '), '23514', null, 'reclamar en blanco no vale');
select lives_ok(format('select reclamar_medida(%s, %L)', pg_temp.medida('d8'), 'Tengo 30 años'), 'puede reclamar');
select throws_ok(format('select reclamar_medida(%s, %L)', pg_temp.medida('d8'), 'otra'), 'P0002', null, 'una vez por decisión');
select pg_temp.como('e8');
select throws_ok(format('select reclamar_medida(%s, %L)', pg_temp.medida('d8'), 'ajena'), 'P0002', null, 'nadie reclama por otro');
select is((select count(*)::int from reclamaciones_pendientes()), 0, 'ni ve las reclamaciones');
select throws_ok(format('select resolver_medida(%s, false)', pg_temp.medida('d8')), '42501', null, 'ni las resuelve');
select throws_ok($$ select * from medidas_moderacion $$, '42501', null, 'nadie lee la tabla');
select throws_ok($$ select preparar_aviso_reclamacion(pg_temp.id('d8')) $$, '42501', null, 'ni los correos de quien modera');

reset role;
select is(jsonb_array_length(preparar_aviso_reclamacion(pg_temp.id('d8')) -> 'correos'), 2, 'la reclamación avisa a quienes moderan');
select is(preparar_aviso_reclamacion(pg_temp.id('d8')), null, 'una sola vez');

select pg_temp.como('a8');
select results_eq($$ select texto, con_denuncia from reclamaciones_pendientes() $$, $$ values ('Tengo 30 años', true) $$, 'moderación la lee');
select is(denuncias_por_revisar(), 2, 'y cuenta la denuncia y la reclamación');
select throws_ok(format('select resolver_medida(%s, false)', pg_temp.medida('d8')), 'P0001', null, 'con una denuncia abierta, se decide en la denuncia');

-- Descartada: vuelve a verse y se le responde.
select moderar_denuncia(pg_temp.abierta('d8'), 'descartada');
select ok(not pg_temp.oculto('d8'), 'al descartarla vuelve a verse');
select pg_temp.como('d8');
select results_eq($$ select estado, recurso_estado from mis_medidas() $$, $$ values ('levantada', 'aceptado') $$, 'sabe que se aceptó su reclamación');
select medida_entendida(pg_temp.medida('d8'));
select is((select count(*)::int from mis_medidas()), 0, 'y deja de verlo al pulsar «Entendido»');
select pg_temp.como('c8');
select is((select estado from mis_denuncias()), 'descartada', 'quien denunció sabe que se revisó');

-- Suspendido por una persona.
select denunciar_perfil(pg_temp.id('d8'), 'spam');
select pg_temp.como('a8');
select moderar_denuncia(pg_temp.abierta('d8'), 'confirmada', true);
select pg_temp.como('d8');
select results_eq($$ select motivo, estado, recurso_estado from mis_medidas() $$, $$ values ('spam', 'firme', null::text) $$, 'la decisión consta como firme');
select reclamar_medida(pg_temp.medida('d8'), 'No vendo nada');
select pg_temp.como('a8');
select ok((select decidi_yo from reclamaciones_pendientes()), 'avisa a quien ya lo decidió');
select pg_temp.como('b8');
select resolver_medida(pg_temp.medida('d8'), true, 'Hay mensajes de venta');
select pg_temp.como('d8');
select results_eq($$ select estado, recurso_estado, respuesta from mis_medidas() $$, $$ values ('firme', 'rechazado', 'Hay mensajes de venta') $$, 'recibe la respuesta');
select ok(pg_temp.oculto('d8'), 'y sigue oculto');
-- Otra denuncia descartada no levanta lo que decidió una persona.
reset role;
insert into denuncias (denunciante_id, denunciado_id, motivo) values (pg_temp.id('e8'), pg_temp.id('d8'), 'otro');
select pg_temp.como('a8');
select moderar_denuncia(pg_temp.abierta('d8'), 'descartada');
select ok(pg_temp.oculto('d8'), 'una denuncia descartada no levanta una decisión firme');

-- Reclamación aceptada: también se quita el veto del email.
reset role;
update medidas_moderacion set recurso_en = null, recurso_estado = null where id = pg_temp.medida('d8');
select pg_temp.como('d8');
select reclamar_medida(pg_temp.medida('d8'), 'Lo he corregido');
select pg_temp.como('b8');
select resolver_medida(pg_temp.medida('d8'), false);
select ok(not pg_temp.oculto('d8'), 'aceptada, vuelve a verse');
reset role;
select is((select count(*)::int from cuentas_vetadas), 0, 'y su email deja de estar vetado');

-- Una confirmada antigua no deja oculto para siempre a quien se ocultó por otra cosa.
update perfiles set oculto_por_moderacion = true where id = pg_temp.id('d8');
insert into denuncias (denunciante_id, denunciado_id, motivo) values (pg_temp.id('e8'), pg_temp.id('d8'), 'otro');
select pg_temp.como('a8');
select moderar_denuncia(pg_temp.abierta('d8'), 'descartada');
select ok(not pg_temp.oculto('d8'), 'al no quedar nada pendiente, vuelve a verse');

-- Quien denunció borra su cuenta: el perfil oculto no se queda sin revisar.
reset role;
update perfiles set oculto_por_moderacion = true where id = pg_temp.id('d8');
select pg_temp.como('a8');
select is((select con_denuncia from reclamaciones_pendientes()), false, 'un perfil oculto sin denuncia sale en la cola');
select lives_ok(format('select resolver_medida(%s, false)', pg_temp.medida('d8')), 'y se puede resolver');
select ok(not pg_temp.oculto('d8'), 'y vuelve a verse');

-- Fotos.
reset role;
update medidas_moderacion set vista_en = now();
insert into denuncias (denunciante_id, denunciado_id, motivo, mensaje_id) values (pg_temp.id('e8'), pg_temp.id('d8'), 'contenido_sexual', 1);
insert into fotos_denunciadas (denuncia_id, denunciante_id, denunciado_id, ambito, rutas, oculta)
values (pg_temp.abierta('d8'), pg_temp.id('e8'), pg_temp.id('d8'), 'perfil', array['x/a.jpg'], true);
select pg_temp.como('d8');
select results_eq($$ select tipo, estado from mis_medidas() $$, $$ values ('fotos', 'provisional') $$, 'las fotos ocultas también se explican');
select pg_temp.como('a8');
select moderar_denuncia(pg_temp.abierta('d8'), 'confirmada');
select pg_temp.como('d8');
select results_eq($$ select tipo, estado from mis_medidas() $$, $$ values ('fotos', 'firme') $$, 'y si se quitan');
select ok(not pg_temp.oculto('d8'), 'sin ocultar el perfil');
select ok((exportar_mis_datos() -> 'medidas_moderacion' -> 0 ->> 'desde') ~ '^\d{4}-\d\d-\d\d$', 'al descargar mis datos sale el día, no la hora');
select ok(jsonb_array_length(exportar_mis_datos() -> 'medidas_moderacion') > 2, 'salen al descargar mis datos');
select lives_ok($$ select borrar_mi_cuenta() $$, 'y se van al borrar la cuenta');


-- Un posible menor sin revisar no se levanta al descartar otra denuncia.
reset role;
update perfiles set oculto_por_moderacion = true where id = pg_temp.id('c8');
update medidas_moderacion set motivo = 'menor' where usuario_id = pg_temp.id('c8');
insert into denuncias (denunciante_id, denunciado_id, motivo) values (pg_temp.id('e8'), pg_temp.id('c8'), 'otro');
select pg_temp.como('a8');
select moderar_denuncia(pg_temp.abierta('c8'), 'descartada');
select ok(pg_temp.oculto('c8'), 'un posible menor sin revisar sigue oculto');
select is((select count(*)::int from reclamaciones_pendientes()), 1, 'y vuelve a la cola para decidirlo');
-- Ni una cuenta que nació oculta por su email.
reset role;
update medidas_moderacion set motivo = 'cuenta_anterior' where usuario_id = pg_temp.id('c8');
insert into denuncias (denunciante_id, denunciado_id, motivo) values (pg_temp.id('e8'), pg_temp.id('c8'), 'spam');
select pg_temp.como('a8');
select moderar_denuncia(pg_temp.abierta('c8'), 'descartada');
select ok(pg_temp.oculto('c8'), 'el email de una cuenta cerrada tampoco se levanta solo');
-- Quien modera no resuelve lo suyo.
select pg_temp.alta('a8');
reset role;
update perfiles set oculto_por_moderacion = true where id = pg_temp.id('a8');
select pg_temp.como('a8');
select throws_ok(format('select resolver_medida(%s, false)', pg_temp.medida('a8')), '42501', null, 'quien modera no resuelve lo suyo');
select is((select count(*)::int from reclamaciones_pendientes() where usuario_id = pg_temp.id('a8')), 0, 'ni lo ve en la cola');

select * from finish();
rollback;
