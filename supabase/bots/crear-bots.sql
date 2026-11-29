-- =============================================================================
-- Bots de prueba de Compostela Match
--
-- Crea (o refresca) perfiles de ejemplo para enseñar la app. Todos llevan
-- es_bot = true, un nombre que empieza por «Bot» y una descripción que dice
-- que son de prueba: la app los etiqueta como «🤖 Bot de prueba».
--
-- Se ejecuta a mano en el editor SQL de Supabase (no es una migración: en
-- local y en el CI no hace falta). Se puede repetir: actualiza las fechas
-- para que los bots sigan «de viaje». Para quitarlos: borrar-bots.sql.
-- Requiere la migración 20261129230000_bots.sql.
-- =============================================================================

drop table if exists bots_datos;
create temporary table bots_datos (
  n int, usuario text, edad int, genero text, ruta text, modo text, ritmo text,
  dias int, sale_en int, idiomas text[], motivo text, sociabilidad text,
  paradas text[], busca text, texto text
);

insert into bots_datos values
  (1,  'Bot Ultreia',      34, 'mujer',     'frances',         'pie',  'moderado',  32, 12, '{es,en}',    'desconectar', 'charlar',    '{comer,fotos}',    'ambos',    'Salgo desde Saint-Jean y me encanta madrugar para ver amanecer.'),
  (2,  'Bot Suseia',       41, 'hombre',    'frances',         'pie',  'tranquilo', 35, 14, '{es,fr}',    'cultura',     'equilibrio', '{historia,comer}', 'personas', 'Voy sin prisa, parando en cada iglesia románica.'),
  (3,  'Bot Bordón',       27, 'mujer',     'frances',         'pie',  'rapido',    25, 9,  '{es,en,de}', 'reto',        'charlar',    '{fotos,beber}',    'grupo',    'Busco grupo con buen ritmo para las etapas largas de la Meseta.'),
  (4,  'Bot Vieira',       58, 'hombre',    'frances',         'bici', 'moderado',  14, 20, '{es,it}',    'deporte',     'silencio',   '{comer}',          'personas', 'En bici desde Pamplona, unos 60 km al día.'),
  (5,  'Bot Calabaza',     30, 'no-binario','frances',         'pie',  'moderado',  10, 5,  '{es,gl}',    'social',      'charlar',    '{beber,comer}',    'ambos',    'Solo los últimos 100 km, desde Sarria. ¡Pulpo en Melide!'),
  (6,  'Bot Brújula',      45, 'mujer',     'portugues',       'pie',  'tranquilo', 13, 18, '{es,pt}',    'desconectar', 'equilibrio', '{fotos,historia}', 'personas', 'Desde Tui, con calma y muchas fotos.'),
  (7,  'Bot Flecha',       38, 'hombre',    'portugues',       'pie',  'moderado',  25, 25, '{pt,en,es}', 'cultura',     'charlar',    '{comer,historia}', 'grupo',    'Saliendo de Oporto por el interior.'),
  (8,  'Bot Marea',        29, 'mujer',     'portugues-costa', 'pie',  'moderado',  12, 30, '{es,en}',    'desconectar', 'charlar',    '{fotos,beber}',    'ambos',    'Por la costa, con el mar a la izquierda todo el camino.'),
  (9,  'Bot Cantábrico',   50, 'hombre',    'norte',           'pie',  'rapido',    34, 15, '{es,eu,fr}', 'reto',        'silencio',   '{comer}',          'personas', 'Irún–Santiago. Etapas largas y buena sidra.'),
  (10, 'Bot Gaviota',      33, 'mujer',     'norte',           'pie',  'moderado',  36, 40, '{es,en}',    'cultura',     'equilibrio', '{fotos,historia}', 'ambos',    'Me apetecen las playas y los pueblos marineros.'),
  (11, 'Bot Primitivo',    47, 'hombre',    'primitivo',       'pie',  'moderado',  14, 22, '{es}',       'reto',        'equilibrio', '{historia}',       'personas', 'Desde Oviedo, por Hospitales si el tiempo deja.'),
  (12, 'Bot Ferrol',       24, 'mujer',     'ingles',          'pie',  'rapido',    5,  8,  '{es,en}',    'social',      'charlar',    '{beber,comer}',    'grupo',    'Camino Inglés en cinco días, desde Ferrol.'),
  (13, 'Bot Sil',          36, 'mujer',     'invierno',        'pie',  'moderado',  12, 6,  '{es,gl,en}', 'desconectar', 'charlar',    '{comer,fotos}',    'ambos',    'Desde Ponferrada por el valle del Sil y la Ribeira Sacra.'),
  (14, 'Bot Ribeira',      44, 'hombre',    'invierno',        'pie',  'tranquilo', 13, 10, '{es,pt}',    'cultura',     'equilibrio', '{historia,beber}', 'grupo',    'Me encantan los viñedos en bancales y los monasterios.'),
  (15, 'Bot Plata',        52, 'hombre',    'plata',           'pie',  'moderado',  37, 20, '{es,de}',    'reto',        'silencio',   '{historia}',       'personas', 'Desde Sevilla, madrugando para evitar el calor.'),
  (16, 'Bot Fisterra',     31, 'mujer',     'finisterre',      'pie',  'moderado',  5,  7,  '{es,fr,en}', 'desconectar', 'charlar',    '{fotos,comer}',    'ambos',    'De Santiago al faro de Fisterra para ver la puesta de sol.'),
  (17, 'Bot Minji', 28, 'mujer', 'frances', 'pie', 'moderado', 33, -3, '{ko,en}', 'reto', 'charlar', '{fotos,comer}', 'ambos', 'Vengo de Seúl; es mi primer Camino y voy despacio con mis rodillas.'),
  (18, 'Bot Haruto', 35, 'hombre', 'frances', 'pie', 'rapido', 30, -2, '{ja,en}', 'deporte', 'silencio', '{historia}', 'personas', 'Camino rápido por la mañana y descanso por la tarde.'),
  (19, 'Bot Wei', 31, 'mujer', 'frances', 'pie', 'tranquilo', 35, 4, '{zh,en,es}', 'cultura', 'equilibrio', '{historia,fotos}', 'grupo', 'Me interesan las catedrales y la arquitectura románica.'),
  (20, 'Bot Joost', 46, 'hombre', 'frances', 'bici', 'rapido', 12, -1, '{nl,en,de}', 'deporte', 'charlar', '{beber,comer}', 'personas', 'En bici desde León; busco compañía para las subidas gallegas.'),
  (21, 'Bot Kasia', 26, 'mujer', 'frances', 'pie', 'moderado', 32, 10, '{pl,en}', 'social', 'charlar', '{beber,fotos}', 'ambos', 'Viajo sola y me apetece conocer gente de muchos países.'),
  (22, 'Bot Lukas', 39, 'hombre', 'frances', 'pie', 'moderado', 31, 15, '{de,en}', 'desconectar', 'equilibrio', '{comer}', 'ambos', 'Necesito un mes sin pantallas. Prometo hablar poco del trabajo.'),
  (23, 'Bot Giulia', 33, 'mujer', 'frances', 'pie', 'tranquilo', 34, 21, '{it,es}', 'cultura', 'charlar', '{comer,historia}', 'grupo', 'Me encantan los pueblos pequeños y las conversaciones largas.'),
  (24, 'Bot Sarria', 61, 'hombre', 'frances', 'pie', 'tranquilo', 7, -4, '{es,gl}', 'social', 'charlar', '{comer,beber}', 'grupo', 'Desde Sarria con calma, como cada año.'),
  (25, 'Bot Ana Maria', 55, 'mujer', 'portugues', 'pie', 'moderado', 12, -2, '{pt,es}', 'desconectar', 'equilibrio', '{comer,fotos}', 'ambos', 'Desde Valença, con ganas de compartir mesa al final del día.'),
  (26, 'Bot Thomas', 42, 'hombre', 'portugues', 'pie', 'rapido', 10, 12, '{en,fr}', 'reto', 'silencio', '{historia}', 'personas', 'Corro maratones; el Camino es otra forma de cansarme.'),
  (27, 'Bot Yuna', 24, 'mujer', 'portugues', 'pie', 'moderado', 13, 30, '{ko,en}', 'social', 'charlar', '{fotos,beber}', 'grupo', 'Estudiante de intercambio, busco grupo para hacer el Portugués.'),
  (28, 'Bot Rita', 37, 'mujer', 'portugues', 'bici', 'moderado', 8, 18, '{pt,en}', 'deporte', 'equilibrio', '{comer}', 'ambos', 'En bici desde Oporto por el interior.'),
  (29, 'Bot Atlantico', 44, 'hombre', 'portugues-costa', 'pie', 'moderado', 12, -1, '{pt,es,en}', 'desconectar', 'silencio', '{fotos}', 'personas', 'Me basta el mar y una buena caminata.'),
  (30, 'Bot Clara', 30, 'mujer', 'portugues-costa', 'pie', 'tranquilo', 13, 9, '{es,en}', 'cultura', 'charlar', '{fotos,historia}', 'ambos', 'Quiero ver todos los faros de la costa.'),
  (31, 'Bot Mateus', 27, 'hombre', 'portugues-costa', 'pie', 'rapido', 10, 25, '{pt,en}', 'reto', 'charlar', '{beber}', 'grupo', 'Surfista; si hay olas me paro un rato.'),
  (32, 'Bot Iker', 38, 'hombre', 'norte', 'pie', 'rapido', 34, -5, '{eu,es,en}', 'reto', 'equilibrio', '{comer}', 'ambos', 'De Irún a Santiago sin prisas pero sin pausa.'),
  (33, 'Bot Emma', 29, 'mujer', 'norte', 'pie', 'moderado', 35, 14, '{en,de}', 'desconectar', 'charlar', '{fotos,beber}', 'grupo', 'Quiero playas, sidra y buena compañía.'),
  (34, 'Bot Pierre', 51, 'hombre', 'norte', 'pie', 'tranquilo', 36, 35, '{fr,es}', 'cultura', 'silencio', '{historia}', 'personas', 'Me gusta caminar despacio y entrar en cada iglesia.'),
  (35, 'Bot Covadonga', 40, 'mujer', 'primitivo', 'pie', 'moderado', 13, -2, '{es,en}', 'reto', 'equilibrio', '{historia,comer}', 'ambos', 'Asturiana; conozco bien la subida a Hospitales.'),
  (36, 'Bot Erik', 34, 'hombre', 'primitivo', 'pie', 'rapido', 12, 20, '{en,nl}', 'deporte', 'silencio', '{fotos}', 'personas', 'Me gusta la montaña y las etapas duras.'),
  (37, 'Bot Siobhan', 45, 'mujer', 'ingles', 'pie', 'moderado', 5, -1, '{en}', 'cultura', 'charlar', '{beber,historia}', 'grupo', 'Desde Ferrol, como los peregrinos irlandeses de antaño.'),
  (38, 'Bot Liam', 23, 'hombre', 'ingles', 'pie', 'rapido', 5, 12, '{en,es}', 'social', 'charlar', '{beber}', 'ambos', 'Cinco días y todos los cafés posibles.'),
  (39, 'Bot Lucia', 36, 'mujer', 'invierno', 'pie', 'moderado', 12, 3, '{es,it}', 'desconectar', 'equilibrio', '{comer,fotos}', 'ambos', 'El Sil me parece el paisaje más bonito de Galicia.'),
  (40, 'Bot Xoan', 58, 'hombre', 'invierno', 'pie', 'tranquilo', 13, -3, '{gl,es}', 'cultura', 'charlar', '{historia,beber}', 'grupo', 'Conozco cada bodega de la Ribeira Sacra.'),
  (41, 'Bot Helga', 49, 'mujer', 'plata', 'pie', 'moderado', 36, 16, '{de,es}', 'reto', 'silencio', '{historia}', 'personas', 'Desde Sevilla; madrugo mucho por el calor.'),
  (42, 'Bot Nico', 29, 'hombre', 'finisterre', 'pie', 'moderado', 5, 6, '{es,en,it}', 'desconectar', 'charlar', '{fotos,comer}', 'ambos', 'Quiero llegar al faro de Fisterra al atardecer.');

-- Cuentas (sin contraseña: nadie puede entrar con ellas).
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select ('b0700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'bot' || lpad(n::text, 2, '0') || '@bots.compostela.invalid', '', now(),
       '{"provider":"email","providers":["email"]}', '{"bot":true}', now(), now()
from bots_datos
on conflict (id) do nothing;

-- Consentimientos: sin términos aceptados no aparecerían en la app.
insert into public.consentimientos (usuario_id, tipo, version, aceptado)
select ('b0700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, t, '1', true
from bots_datos, unnest(array['terminos', 'privacidad']) t
where not exists (
  select 1 from public.consentimientos c
  where c.usuario_id = ('b0700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid and c.tipo = t
);

-- Perfiles: siempre marcados como bot y con la descripción avisándolo.
insert into public.perfiles (id, usuario, edad, fecha_nacimiento, genero, descripcion, idiomas, modo, ritmo,
                             dias, fecha_inicio, ruta_id, etapa, motivo, sociabilidad, paradas, busca, es_bot)
select ('b0700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       usuario, edad, (current_date - make_interval(years => edad, days => 40))::date, genero,
       '🤖 Perfil de prueba (bot). ' || texto,
       idiomas, modo, ritmo, dias, current_date + sale_en, ruta, 1, motivo, sociabilidad, paradas, busca, true
from bots_datos
on conflict (id) do update
  set fecha_inicio = excluded.fecha_inicio,
      descripcion  = excluded.descripcion,
      es_bot       = true,
      visible      = true;

-- Grupos de bots en el Francés, el Portugués y el de Invierno (aceptan solicitudes).
insert into public.grupos (creador_id, nombre, descripcion, modo, ritmo, ruta_id, fecha_inicio, dias, plazas)
select g.creador, g.nombre, g.descripcion, 'pie', 'moderado', p.ruta_id, p.fecha_inicio, p.dias, 6
from (values
  ('b0700000-0000-4000-8000-000000000001'::uuid, '🤖 Bots madrugadores', 'Grupo de prueba llevado por bots: pide plaza para ver cómo funciona el chat de grupo.'),
  ('b0700000-0000-4000-8000-000000000007'::uuid, '🤖 Bots por Portugal', 'Grupo de prueba llevado por bots: pide plaza para ver cómo funciona el chat de grupo.'),
  ('b0700000-0000-4000-8000-000000000013'::uuid, '🤖 Bots del Sil', 'Grupo de prueba llevado por bots: pide plaza para ver cómo funciona el chat de grupo.')
) as g(creador, nombre, descripcion)
join public.perfiles p on p.id = g.creador
where not exists (select 1 from public.grupos x where x.creador_id = g.creador and x.nombre = g.nombre);

-- Las fechas de los grupos siguen a las de sus bots.
update public.grupos gr set fecha_inicio = p.fecha_inicio
from public.perfiles p
where p.id = gr.creador_id and p.es_bot;

-- Miembros: quien crea y otro bot de la misma ruta.
insert into public.grupo_miembros (grupo_id, usuario_id, estado)
select g.id, m.id, 'miembro'
from public.grupos g
join public.perfiles c on c.id = g.creador_id and c.es_bot
join public.perfiles m on m.es_bot and m.ruta_id = g.ruta_id
  and (m.id = g.creador_id or m.id in ('b0700000-0000-4000-8000-000000000003'::uuid, 'b0700000-0000-4000-8000-000000000006'::uuid, 'b0700000-0000-4000-8000-000000000014'::uuid))
on conflict (grupo_id, usuario_id) do nothing;

drop table bots_datos;

select usuario, ruta_id, fecha_inicio from public.perfiles where es_bot order by ruta_id, usuario;
