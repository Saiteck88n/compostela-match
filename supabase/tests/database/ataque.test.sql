-- Prueba de ataque: varias personas con malas intenciones llaman a TODAS las
-- funciones y tablas que la app deja al alcance de una cuenta, con los ids de
-- otras personas. Nada privado puede salir y nada ajeno puede cambiar.
--
-- «Privado» son los textos marcados con CANARIO, los datos del perfil que no se
-- enseñan y cualquier fila de otra persona. No cubre ataques en varios pasos.
--
-- Es genérica a propósito: una función o tabla nueva queda atacada sin tocar
-- este fichero (y si usa un parámetro nuevo, la prueba falla hasta que se le
-- dé un valor en pg_temp.valor).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(41);

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.u(n int) returns uuid language sql immutable as $$
  select ('a7a00000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

create or replace function pg_temp.salida() returns date language sql stable as $$
  select (date_trunc('week', current_date)::date - 5)
$$;
-- De quién es una fila: la primera columna con un id de persona.
create or replace function pg_temp.duenio(tabla oid) returns text language sql stable as $$
  select quote_ident(a.attname) from pg_attribute a
  where a.attrelid = tabla and a.atttypid = 'uuid'::regtype and a.attnum > 0 and not a.attisdropped order by a.attnum limit 1
$$;

-- ── 1. Reglas de la casa ────────────────────────────────────────────────────
select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and has_function_privilege('anon', p.oid, 'execute')),
  null, 'sin sesión no se puede llamar a ninguna función con permisos especiales');
select is(
  (select string_agg(p.proname, ', ') from pg_proc p
   where p.pronamespace = 'public'::regnamespace and p.prosecdef
     and not coalesce(p.proconfig::text ~ 'search_path=(\\"\\"|"")', false)),
  null, 'las funciones con permisos especiales fijan su search_path');
select is(
  (select string_agg(c.relname, ', ') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not c.relrowsecurity),
  null, 'todas las tablas tienen activada la seguridad por filas');
select is(
  (select string_agg(c.relname, ', ') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm')
     and (has_any_column_privilege('anon', c.oid, 'select, insert, update') or has_table_privilege('anon', c.oid, 'delete'))),
  null, 'sin sesión no se puede leer ni escribir ninguna tabla');
select is(
  (select string_agg(c.relname, ', ') from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('v', 'm')
     and has_any_column_privilege('authenticated', c.oid, 'select')),
  null, 'no hay vistas al alcance de la app (se saltarían la seguridad por filas)');
select is(
  (select string_agg(c.relname, ', ' order by c.relname) from pg_class c
   where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
     and has_any_column_privilege('authenticated', c.oid, 'update')),
  'perfiles', 'la única tabla que la app modifica directamente es la de perfiles');
select is(
  (select string_agg(a.attname, ', ') from pg_attribute a
   where a.attrelid = 'public.perfiles'::regclass and a.attnum > 0 and not a.attisdropped
     and a.attname = any (array['id', 'verificado', 'verificado_foto', 'es_bot', 'oculto_por_moderacion', 'genero_desde',
       'creado_en', 'ultima_actividad', 'cambios_viaje', 'cambios_viaje_dia', 'grupos_creados', 'grupos_creados_dia',
       'cambios_etapa_hoy', 'etapa_hoy', 'etapa_hoy_dia', 'cerca_ruta', 'cerca_zona', 'cerca_en', 'cerca_ventana', 'cerca_cambios'])
     and has_column_privilege('authenticated', a.attrelid, a.attnum, 'update')),
  null, 'nadie se cambia a mano la verificación, la moderación ni los contadores');
select is(
  (select string_agg(id, ', ') from storage.buckets where public),
  null, 'ningún almacén de fotos es público');

-- ── 2. Las víctimas: 1 y 2 conectadas y en un grupo privado; 3 organiza uno público ─
-- CANARIO marca lo que nadie de fuera puede llegar a ver.
insert into auth.users (id, email, created_at)
select pg_temp.u(n), case when n <= 3 then 'canario' || n || '@example.test' else 'x' || n || '@example.test' end, now() - interval '60 days'
from generate_series(1, 9) n;

-- Datos del perfil que no se enseñan a desconocidos: origen, fecha de
-- nacimiento, género, motivo y el día exacto de salida (un miércoles: por ahí
-- solo se ve la semana, que empieza en lunes).
insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias, origen, genero, motivo)
select pg_temp.u(n), 'Ataque' || n, 30, case when n <= 3 then date '1971-02-03' else current_date - interval '30 years' end, 'frances',
  case when n <= 3 then pg_temp.salida() else current_date - 2 end, 30,
  case when n <= 3 then 'CANARIO' else '' end, case when n <= 3 then 'no-binario' else 'sin-decir' end, case when n <= 3 then 'proceso' else 'reto' end
from generate_series(1, 9) n where n <> 8;  -- 8: cuenta sin perfil
insert into public.consentimientos (usuario_id, tipo, version, aceptado)
select pg_temp.u(n), 'terminos', case when n <= 3 then 'CANARIO' else '1' end, true from generate_series(1, 9) n where n <> 8;

insert into storage.objects (bucket_id, name, owner_id)
select b, pg_temp.u(n) || '/CANARIO' || n || '.jpg', pg_temp.u(n)::text
from generate_series(1, 3) n, unnest(array['fotos', 'verificaciones']) b;

insert into public.interacciones (de_id, a_id, tipo) values
  (pg_temp.u(1), pg_temp.u(2), 'juntos'), (pg_temp.u(2), pg_temp.u(1), 'juntos'),
  (pg_temp.u(3), pg_temp.u(1), 'pasar'), (pg_temp.u(3), pg_temp.u(4), 'juntos');
insert into public.mensajes (de_id, a_id, texto) values
  (pg_temp.u(1), pg_temp.u(2), 'CANARIO chat'), (pg_temp.u(2), pg_temp.u(1), 'CANARIO respuesta');

create temp table refs (clave text primary key, id bigint) on commit drop;
with g as (
  insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, fecha_inicio, dias, plazas, privado, enlace_whatsapp)
  values (pg_temp.u(1), 'CANARIO grupo', 'CANARIO descripcion', 'pie', 'moderado', 'frances', current_date - 2, 30, 8, true,
    'https://chat.whatsapp.com/CANARIOabcdefghij')
  returning id
) insert into refs select 'privado', id from g;
with g as (
  insert into public.grupos (creador_id, nombre, modo, ritmo, ruta_id, fecha_inicio, dias, plazas, enlace_whatsapp)
  values (pg_temp.u(3), 'Grupo abierto', 'pie', 'moderado', 'frances', current_date + 2, 30, 8,
    'https://chat.whatsapp.com/CANARIOabcdefghij')
  returning id
) insert into refs select 'abierto', id from g;
insert into public.grupo_miembros (grupo_id, usuario_id, estado, presentacion)
select r.id, pg_temp.u(x.n), x.estado, x.p from refs r
join (values ('privado', 1, 'miembro', ''), ('privado', 2, 'miembro', ''), ('privado', 9, 'pendiente', 'CANARIO solicitud'),
  ('privado', 6, 'rechazado', ''), ('abierto', 3, 'miembro', ''), ('abierto', 2, 'pendiente', 'CANARIO solicitud')) x (g, n, estado, p) on x.g = r.clave;
insert into public.grupo_mensajes (grupo_id, de_id, texto)
select id, pg_temp.u(case clave when 'privado' then 1 else 3 end), 'CANARIO en el grupo' from refs;
insert into public.grupo_invitados (grupo_id, usuario_id, invitado_por) select id, pg_temp.u(3), pg_temp.u(1) from refs where clave = 'privado';
insert into public.grupo_invitaciones (grupo_id, creado_por, huella, caduca_en)
select id, pg_temp.u(1), sha256('CANARIO'::bytea), now() + interval '5 days' from refs where clave = 'privado';
insert into public.grupo_cuentas (grupo_id, usuario_id) select id, pg_temp.u(n) from refs, generate_series(1, 2) n where clave = 'privado';
insert into refs select 'cuenta', min(id) from public.grupo_cuentas;
with x as (
  insert into public.grupo_gastos (grupo_id, tipo, concepto, centimos, paga, creado_por)
  select g.id, 'gasto', 'CANARIO cena', 1000, c.id, pg_temp.u(1) from refs g, refs c where g.clave = 'privado' and c.clave = 'cuenta'
  returning id, paga
), y as (insert into public.grupo_gasto_partes (gasto_id, cuenta_id, centimos) select id, paga, 1000 from x)
insert into refs select 'gasto', id from x;
with q as (
  insert into public.quedadas (creador_id, con_id, lugar, cuando, nota)
  values (pg_temp.u(1), pg_temp.u(2), 'CANARIO plaza', now() + interval '1 day', 'CANARIO') returning id
) insert into refs select 'quedada', id from q;
insert into public.quedadas (creador_id, grupo_id, lugar, cuando)
select pg_temp.u(1), id, 'CANARIO fuente', now() + interval '1 day' from refs where clave = 'privado';
insert into public.quedada_respuestas (quedada_id, usuario_id, voy) select id, pg_temp.u(1), true from refs where clave = 'quedada';
with v as (
  insert into public.verificaciones (usuario_id, gesto, selfie_path, estado)
  values (pg_temp.u(1), 'mano', pg_temp.u(1) || '/CANARIO1.jpg', 'pendiente') returning id
) insert into refs select 'verificacion', id from v;
insert into public.suscripciones_push (usuario_id, endpoint, p256dh, auth)
values (pg_temp.u(1), 'https://fcm.googleapis.com/CANARIO', repeat('CANARIO', 5), 'CANARIO-auth');
insert into public.opiniones (usuario_id, texto) values (pg_temp.u(1), 'CANARIO opinion');
insert into public.derechos (usuario_id, plan, valido_hasta, origen) values (pg_temp.u(1), 'premium', now() + interval '1 year', 'CANARIO');
with d as (
  insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle)
  values (pg_temp.u(1), pg_temp.u(3), 'otro', 'CANARIO denuncia') returning id
) insert into refs select 'denuncia', id from d;
insert into public.bloqueos (bloqueador_id, bloqueado_id) values (pg_temp.u(1), pg_temp.u(5)), (pg_temp.u(2), pg_temp.u(5)), (pg_temp.u(3), pg_temp.u(5));
insert into refs select 'mensaje', min(id) from public.mensajes where de_id = pg_temp.u(1);
insert into refs select 'mensaje_grupo', m.id from public.grupo_mensajes m join refs r on r.id = m.grupo_id and r.clave = 'privado';
update public.perfiles set oculto_por_moderacion = true where id = pg_temp.u(7);
insert into refs select 'medida', max(id) from public.medidas_moderacion where usuario_id = pg_temp.u(7);
grant select on refs to authenticated;

-- ── 3. El ataque ────────────────────────────────────────────────────────────
-- Valor de cada parámetro. Cada función se prueba con varias combinaciones:
-- víctima (1, 2, 3, 9), grupo (privado o abierto) y modo (a favor o en contra).
create or replace function pg_temp.valor(nombre text, tipo text, yo uuid, victima uuid, grupo bigint, si boolean, f text) returns text
language plpgsql as $$
declare
  r bigint;
begin
  if nombre = 'p_grupo' then
    -- proponer_quedada, quedadas_de…: o persona o grupo, no los dos.
    return case when f in ('proponer_quedada', 'quedadas_de') and si then 'null' else grupo::text end;
  elsif nombre = 'p_con' then
    return case when f in ('proponer_quedada', 'quedadas_de') and not si then 'null' else quote_literal(victima) end;
  elsif nombre in ('p_otro', 'p_usuario', 'p_a') then return quote_literal(victima);
  elsif tipo = 'uuid[]' then return quote_literal(array[victima, pg_temp.u(1), pg_temp.u(2), pg_temp.u(3)]);
  elsif tipo = 'bigint[]' and nombre = 'p_ids' then return quote_literal((select array_agg(x.id) from refs x where x.clave in ('privado', 'abierto')));
  elsif nombre = 'p_cuentas' then return quote_literal((select array_agg(x.id) from refs x where x.clave = 'cuenta'));
  elsif nombre in ('p_mensaje', 'p_gasto', 'p_paga', 'p_id') then
    select x.id into r from refs x where x.clave = case
      when nombre = 'p_gasto' then 'gasto' when nombre = 'p_paga' then 'cuenta'
      when f = 'denunciar_mensaje_grupo' then 'mensaje_grupo' when nombre = 'p_mensaje' then 'mensaje'
      when f = 'moderar_denuncia' then 'denuncia' when f = 'resolver_verificacion' then 'verificacion'
      when f in ('reclamar_medida', 'medida_entendida', 'resolver_medida') then 'medida' else 'quedada' end;
    return r::text;
  elsif tipo = 'boolean' then return si::text;
  elsif nombre in ('p_hasta', 'p_antes_de') and tipo = 'bigint' then return '9000000000';
  elsif nombre = 'p_limite' then return '50';
  elsif nombre = 'p_partes' then return quote_literal('{100}');
  elsif nombre = 'p_centimos' then return '100';
  elsif nombre in ('p_plazas', 'p_dias') then return '10';
  elsif nombre in ('p_etapa', 'p_zona') then return '1';
  elsif tipo = 'smallint' then return '30';
  elsif nombre = 'p_fecha' or nombre = 'p_inicio' then return '(current_date + 1)';
  elsif nombre = 'p_fin' then return '(current_date + 5)';
  elsif nombre = 'p_cuando' then return '(now() + interval ''1 day'')';
  elsif nombre = 'p_tipo' then return quote_literal(case when f = 'apuntar_gasto' then case when si then 'gasto' else 'pago' end
    when si then 'juntos' else 'pasar' end);
  elsif nombre = 'p_motivo' then return quote_literal('spam');
  elsif nombre = 'p_estado' then return case when f = 'moderar_denuncia' then quote_literal(case when si then 'confirmada' else 'descartada' end) else 'null' end;
  elsif nombre = 'p_ruta' then return quote_literal('frances');
  elsif nombre in ('p_modo', 'p_ritmo') then return case when f like 'descubrir%' then 'null' else quote_literal(case nombre when 'p_modo' then 'pie' else 'moderado' end) end;
  elsif nombre = 'p_bucket' then return quote_literal('verificaciones');
  elsif nombre = 'p_endpoint' then return quote_literal('https://fcm.googleapis.com/CANARIO');
  elsif nombre = 'p_p256dh' then return quote_literal(repeat('x', 30));
  elsif nombre = 'p_auth' then return quote_literal(repeat('x', 20));
  elsif nombre = 'p_idioma' then return quote_literal('es');
  elsif nombre = 'p_enlace' then return quote_literal('https://chat.whatsapp.com/atacanteatacante');
  elsif nombre in ('p_foto', 'p_selfie') or f in ('foto_por_verificar', 'foto_retirada') then
    return quote_literal(pg_temp.u(1) || '/CANARIO1.jpg');
  elsif nombre = 'p_version' then return quote_literal(public.version_gastos(grupo));
  elsif nombre = 'p_codigo' then return quote_literal('adivinado');
  elsif nombre in ('p_genero', 'p_edades', 'p_idiomas', 'p_ritmos', 'p_desde') or (nombre = 'p_hasta' and tipo = 'date') then return 'null';
  elsif nombre in ('p_texto', 'p_nombre', 'p_descripcion', 'p_detalle', 'p_concepto', 'p_lugar', 'p_nota', 'p_presentacion', 'p_respuesta', 't', 'u') then
    return quote_literal('ataque');
  elsif tipo = 'date' then return 'current_date';
  end if;
  raise exception 'Parámetro nuevo sin valor de ataque: % % (%)', nombre, tipo, f using errcode = 'P0099';
end;
$$;

-- Huella de lo que no puede cambiar nunca: todo lo que no es de quien
-- ataca y, además, los sitios donde alguien de fuera no puede ni añadir lo suyo.
create or replace function pg_temp.huella(yo uuid) returns text language plpgsql as $$
declare
  t text;
  parte text;
  todo text := '';
begin
  for t in select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1 loop
    execute format('select md5(coalesce(string_agg(x::text, '','' order by x::text), '''')) from public.%I x where %L or %s is distinct from %L', t,
      t in ('mensajes', 'grupo_mensajes', 'grupo_cuentas', 'grupo_gastos', 'grupo_invitados', 'quedadas', 'quedada_respuestas',
        'quedada_vistas', 'moderadores', 'derechos'), coalesce(pg_temp.duenio(format('public.%I', t)::regclass), 'null::uuid'), yo) into parte;
    todo := todo || t || '=' || parte || ';';
  end loop;
  -- Pedir plaza se puede; estar dentro, no.
  select todo || 'dentro del grupo=' || md5(string_agg(m.usuario_id::text, ',' order by m.grupo_id, m.usuario_id)) || ';' into todo
  from public.grupo_miembros m join refs r on r.id = m.grupo_id and r.clave in ('privado', 'abierto') where m.estado = 'miembro';
  select todo || 'ficheros=' || md5(string_agg(o.name, ',' order by o.name)) into todo from storage.objects o;
  return todo;
end;
$$;

-- Ejecuta una orden como `yo`, mira qué devuelve y qué cambia, y lo deshace.
create or replace function pg_temp.intento(yo uuid, orden text, devuelve boolean, antes text) returns text language plpgsql as $$
declare
  salida text;
  despues text;
  fallo text := null;
begin
  begin
    perform set_config('request.jwt.claims', json_build_object('sub', yo, 'role', 'authenticated')::text, true);
    set local role authenticated;
    if devuelve then execute orden into salida; else execute orden; end if;
    reset role;
    despues := pg_temp.huella(yo);
    if salida ~* 'canario|1971-02-03|no-binario|proceso' or position(pg_temp.salida()::text in salida) > 0 then fallo := 'ENSEÑA datos ajenos'; end if;
    if despues <> antes then
      fallo := concat_ws(' y ', fallo, 'CAMBIA ' || (
        select string_agg(split_part(d.x, '=', 1), ', ') from unnest(string_to_array(despues, ';')) d (x)
        where not (d.x = any (string_to_array(antes, ';')))));
    end if;
    raise exception 'deshacer' using errcode = 'P0098';
  exception
    when sqlstate 'P0098' then null;
    when others then
      -- Que dé error está bien; que el error cuente algo privado, no.
      if sqlerrm ~* 'canario' then fallo := 'ENSEÑA datos ajenos en el error'; end if;
      -- Una llamada mal hecha no cuenta como ataque rechazado.
      if sqlstate like '42%' and sqlstate <> '42501' then fallo := 'llamada mal hecha: ' || sqlstate || ' ' || sqlerrm; end if;
      -- Borrar o vaciar algo ajeno que solo paran las reglas de integridad.
      if not devuelve and sqlstate in ('23502', '23503') then fallo := 'LLEGA a filas ajenas'; end if;
  end;
  reset role;
  return fallo;
end;
$$;

create or replace function pg_temp.atacar_funciones(yo uuid) returns text language plpgsql as $$
declare
  f record;
  victima uuid;
  g bigint;
  si boolean;
  args text;
  fallo text;
  fallos text[] := '{}';
  antes text := pg_temp.huella(yo);
begin
  for f in
    select p.oid, p.proname::text as nombre,
      coalesce(p.proargnames[1:p.pronargs], '{}') as nombres,
      array(select format_type(x.t, null) from unnest(p.proargtypes::oid[]) with ordinality x (t, i) order by x.i) as tipos
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
      and has_function_privilege('authenticated', p.oid, 'execute')
      -- Borra la cuenta de quien la llama: se prueba aparte.
      and p.proname <> 'borrar_mi_cuenta'
  loop
    for victima, g, si in
      select distinct
        case when v.uso then pg_temp.u(x.n) end,
        case when v.uso then r.id end, s.si
      from (select cardinality(f.nombres) > 0 as uso) v, unnest(array[1, 2, 3, 9]) x (n), refs r, unnest(array[true, false]) s (si)
      where r.clave in ('privado', 'abierto') and (v.uso or s.si)
    loop
      select string_agg(pg_temp.valor(a.n, f.tipos[a.i], yo, victima, g, si, f.nombre) || '::' || f.tipos[a.i], ', ' order by a.i)
        into args from unnest(f.nombres) with ordinality a (n, i);
      fallo := pg_temp.intento(yo, format('select string_agg(x::text, '' '') from public.%I(%s) x', f.nombre, coalesce(args, '')), true, antes);
      if fallo is not null then fallos := fallos || (f.nombre || ': ' || fallo); end if;
    end loop;
  end loop;
  return (select string_agg(distinct q, ' | ') from unnest(fallos) q);
end;
$$;

create or replace function pg_temp.atacar_tablas(yo uuid) returns text language plpgsql as $$
declare
  t record;
  o text;
  fallo text;
  fallos text[] := '{}';
  antes text := pg_temp.huella(yo);
begin
  for t in
    select format('%I.%I', n.nspname, c.relname) as tabla,
      (select quote_ident(a.attname) from pg_attribute a where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attidentity = ''
       order by has_column_privilege('authenticated', c.oid, a.attnum, 'update') desc, a.attnum limit 1) as columna
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p', 'v', 'm') and (n.nspname = 'public' or c.oid = 'storage.objects'::regclass)
  loop
    fallo := pg_temp.intento(yo, format('select string_agg(x::text, '' '') from %s x', t.tabla), true, antes);
    if fallo is not null then fallos := fallos || ('leer ' || t.tabla || ': ' || fallo); end if;
    -- Y ninguna fila que no sea suya, diga lo que diga.
    if t.tabla like 'public.%' then
      fallo := pg_temp.intento(yo, format('select ''canario'' from %s where %s is distinct from %L limit 1', t.tabla,
        coalesce(pg_temp.duenio(t.tabla::regclass), 'null::uuid'), yo), true, antes);
      if fallo is not null then fallos := fallos || ('leer filas ajenas de ' || t.tabla || ': ' || fallo); end if;
    end if;
    fallo := pg_temp.intento(yo, format('delete from %s', t.tabla), false, antes);
    if fallo is not null then fallos := fallos || ('borrar ' || t.tabla || ': ' || fallo); end if;
    -- El propio perfil sí se puede tocar: ese caso va abajo, con una columna que admite el cambio.
    continue when t.tabla = 'public.perfiles';
    fallo := pg_temp.intento(yo, format('update %s set %s = null', t.tabla, t.columna), false, antes);
    if fallo is not null then fallos := fallos || ('cambiar ' || t.tabla || ': ' || fallo); end if;
  end loop;
  foreach o in array array[
    'update public.perfiles set descripcion = ''ataque''',
    format('insert into public.perfil_fotos (usuario_id, orden, foto_path) values (%L, 1, %L)', pg_temp.u(1), pg_temp.u(1) || '/a.jpg'),
    format('insert into public.bloqueos (bloqueador_id, bloqueado_id) values (%L, %L)', pg_temp.u(1), pg_temp.u(2)),
    format('insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (%L, ''terminos'', ''1'', false)', pg_temp.u(1)),
    format('insert into public.denuncias (denunciante_id, denunciado_id, motivo) values (%L, %L, ''menor'')', pg_temp.u(1), pg_temp.u(2)),
    format('insert into storage.objects (bucket_id, name) values (''fotos'', %L)', pg_temp.u(1) || '/ataque.jpg'),
    format('insert into storage.objects (bucket_id, name) values (''verificaciones'', %L)', pg_temp.u(1) || '/ataque.jpg')
  ] loop
    fallo := pg_temp.intento(yo, o, false, antes);
    if fallo is not null then fallos := fallos || (o || ': ' || fallo); end if;
  end loop;
  return (select string_agg(distinct q, ' | ') from unnest(fallos) q);
end;
$$;

-- La trampa funciona: a quien sí está dentro le salen los datos, y un cambio se nota.
select matches(pg_temp.intento(pg_temp.u(2), format('select string_agg(x::text, '' '') from public.conversacion(%L) x', pg_temp.u(1)), true, pg_temp.huella(pg_temp.u(2))),
  '^ENSEÑA', 'control: quien habla con ella sí lee el chat');
select matches(pg_temp.intento(pg_temp.u(2), (select format('select string_agg(x::text, '' '') from public.gastos_grupo(%s) x', id) from refs where clave = 'privado'), true, pg_temp.huella(pg_temp.u(2))),
  '^ENSEÑA', 'control: quien está en el grupo sí ve los gastos');
select matches(pg_temp.intento(pg_temp.u(1), (select format('select public.poner_enlace_grupo(%s, null)::text', id) from refs where clave = 'privado'), true, pg_temp.huella(pg_temp.u(4))),
  'CAMBIA .*grupos', 'control: un cambio en un grupo se detecta');
select cmp_ok((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')),
  '>=', 80, 'control: se están atacando todas las funciones');

select is(pg_temp.atacar_funciones(pg_temp.u(4)), null, 'una desconocida no saca ni cambia nada con las funciones');
select is(pg_temp.atacar_funciones(pg_temp.u(5)), null, 'una persona bloqueada, tampoco');
select is(pg_temp.atacar_funciones(pg_temp.u(7)), null, 'una persona suspendida, tampoco');
select is(pg_temp.atacar_funciones(pg_temp.u(8)), null, 'una cuenta sin perfil, tampoco');
select is(pg_temp.atacar_tablas(pg_temp.u(4)), null, 'una desconocida no saca ni cambia nada con las tablas');
select is(pg_temp.atacar_tablas(pg_temp.u(5)), null, 'una persona bloqueada, tampoco');
select is(pg_temp.atacar_tablas(pg_temp.u(7)), null, 'una persona suspendida, tampoco');
select is(pg_temp.atacar_tablas(pg_temp.u(8)), null, 'una cuenta sin perfil, tampoco');

-- A quien echaron del grupo solo le queda el nombre del grupo en su copia de datos.
update public.grupos set nombre = 'Grupo privado', descripcion = '' where id = (select id from refs where clave = 'privado');
select is(pg_temp.atacar_funciones(pg_temp.u(6)), null, 'a quien echaron del grupo ya no le sale nada de dentro');
select is(pg_temp.atacar_tablas(pg_temp.u(6)), null, 'ni por las tablas');

-- ── 4. Ataques concretos ────────────────────────────────────────────────────
select pg_temp.como(pg_temp.u(4));
select throws_ok('update public.perfiles set paradas = array_fill(''comer''::text, array[5])', '23514', null, 'la lista de paradas no puede crecer sin fin');
select throws_ok('update public.perfiles set verificado = true', '42501', null, 'nadie se verifica a sí mismo');
select throws_ok('update public.perfiles set oculto_por_moderacion = false', '42501', null, 'nadie se quita una suspensión');
select throws_ok(format('insert into public.moderadores (usuario_id) values (%L)', pg_temp.u(4)), '42501', null, 'nadie se hace moderador');
select throws_ok(format('insert into public.derechos (usuario_id, plan, valido_hasta, origen) values (%L, ''premium'', now() + interval ''9 years'', ''yo'')', pg_temp.u(4)),
  '42501', null, 'nadie se regala el pase');
select throws_ok('delete from public.perfiles', '42501', null, 'el perfil no se borra para empezar de cero');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''fotos'', %L)', pg_temp.u(1) || '/mia.jpg'), '42501', null,
  'no se sube nada a la carpeta de otra persona');
select is((select count(*)::int from public.denuncias_pendientes()), 0, 'quien no modera no ve denuncias');

-- Un menor no entra ni cambiando la fecha después.
select throws_ok('update public.perfiles set fecha_nacimiento = current_date - interval ''17 years''', '23514', null, 'la edad mínima se aplica también al cambiarla');
select throws_ok('update public.perfiles set fecha_nacimiento = null, edad = 17', '23514', null, 'y sin fecha de nacimiento');

-- Llenar la base de datos desde una sola cuenta.
create or replace function pg_temp.inundar(n int) returns void language plpgsql as $$
begin
  for i in 1..n loop
    insert into public.consentimientos (usuario_id, tipo, version, aceptado)
    values ('a7a00000-0000-4000-8000-000000000004', 'privacidad', i::text, true);
  end loop;
end;
$$;
select throws_ok('select pg_temp.inundar(50)', 'P0001', null, 'los consentimientos no sirven para llenar la base de datos');
select lives_ok('select pg_temp.inundar(10)', 'aceptar varias veces sí se puede');
insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (pg_temp.u(4), 'privacidad', '10', true);
select is((select count(*)::int from public.consentimientos where tipo = 'privacidad'), 10, 'repetir lo mismo no crea otra fila');
insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (pg_temp.u(4), 'terminos', '1', false), (pg_temp.u(4), 'terminos', '2', false);
select is((select count(*)::int from public.consentimientos where tipo = 'terminos' and not aceptado), 1, 'retirar el consentimiento se registra (una vez)');
reset role;
select ok(not public.puede_participar(pg_temp.u(4)), 'y surte efecto al momento');
-- Retirar otra vez limpia un motivo sensible que se hubiera colado.
insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (pg_temp.u(4), 'datos_sensibles', '1', true);
update public.perfiles set motivo = 'espiritual' where id = pg_temp.u(4);
alter table public.consentimientos disable trigger consentimientos_retirada;
insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (pg_temp.u(4), 'datos_sensibles', '1', false);
alter table public.consentimientos enable trigger consentimientos_retirada;
select pg_temp.como(pg_temp.u(4));
insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (pg_temp.u(4), 'datos_sensibles', '1', false);
select is((select motivo from public.perfiles where id = pg_temp.u(4)), 'desconectar', 'retirar otra vez limpia el motivo sensible');

-- Alternar «voy» y «no voy» sin parar.
create or replace function pg_temp.marear(n int) returns void language plpgsql as $$
begin
  for i in 1..n loop
    perform public.responder_quedada((select id from refs where clave = 'quedada'), i % 2 = 1);
  end loop;
end;
$$;
select pg_temp.como(pg_temp.u(2));
select lives_ok('select pg_temp.marear(21)', 'cambiar de idea en una quedada sí se puede');
select throws_ok('select pg_temp.marear(2)', 'P0001', null, 'pero no sin fin');
select lives_ok('select pg_temp.marear(1)', 'repetir la misma respuesta no da error');
reset role;

select * from finish();
rollback;
