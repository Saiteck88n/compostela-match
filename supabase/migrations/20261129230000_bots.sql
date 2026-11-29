-- =============================================================================
-- Bots de prueba
--   Perfiles de ejemplo para enseñar la app con algo de vida. Siempre van
--   marcados (es_bot) y la app los etiqueta como «Bot de prueba»: nunca se
--   presentan como personas reales. Se crean y borran con los scripts de
--   supabase/bots/; aquí solo va la marca y su comportamiento automático:
--     * a quien les da «Caminar juntos» le devuelven el «juntos» y saludan;
--     * contestan a los mensajes con un aviso de que son bots;
--     * aceptan solicitudes en sus grupos si hay plazas.
-- =============================================================================

alter table public.perfiles add column es_bot boolean not null default false;

-- Nadie puede marcarse (ni desmarcarse) como bot desde la app: solo SQL de
-- administración. La app escribe como rol `authenticated`; las funciones del
-- servidor nunca tocan esta columna.
create or replace function public.proteger_es_bot()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.es_bot := case when tg_op = 'UPDATE' then old.es_bot else false end;
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_es_bot() from public, anon, authenticated;

create trigger perfiles_proteger_es_bot
  before insert or update on public.perfiles
  for each row execute function public.proteger_es_bot();

create or replace function public.es_bot(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.es_bot from public.perfiles p where p.id = u), false);
$$;
revoke all on function public.es_bot(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- «Caminar juntos» con un bot: conexión al momento y saludo.
-- ---------------------------------------------------------------------------
create or replace function public.bot_responde_juntos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo = 'juntos' and public.es_bot(new.a_id) and not public.es_bot(new.de_id) then
    insert into public.interacciones (de_id, a_id, tipo)
    values (new.a_id, new.de_id, 'juntos')
    on conflict (de_id, a_id) do update set tipo = 'juntos';
    if not exists (select 1 from public.mensajes m where m.de_id = new.a_id and m.a_id = new.de_id) then
      insert into public.mensajes (de_id, a_id, texto)
      values (new.a_id, new.de_id,
        '🤖 ¡Hola! Soy un bot de prueba de Compostela Match, no una persona. Estoy aquí para que veas cómo funcionan las conexiones y el chat.');
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.bot_responde_juntos() from public, anon, authenticated;

create trigger interacciones_bot_responde
  after insert or update of tipo on public.interacciones
  for each row execute function public.bot_responde_juntos();

-- ---------------------------------------------------------------------------
-- Mensajes a un bot: respuesta automática, una por «turno»: si ya contestó
-- después de tu mensaje anterior, no repite (escribir 5 seguidos = 1 respuesta).
-- ---------------------------------------------------------------------------
create or replace function public.bot_contesta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  respuesta constant text := '🤖 Soy un bot de prueba y no leo los mensajes. ¡Buen Camino! Cuando haya peregrinos de verdad en tu ruta, aparecerán en Descubre.';
  anterior bigint;
begin
  if not public.es_bot(new.a_id) or public.es_bot(new.de_id) then
    return new;
  end if;
  select max(m.id) into anterior from public.mensajes m
  where m.de_id = new.de_id and m.a_id = new.a_id and m.id < new.id;
  if not exists (
    select 1 from public.mensajes m
    where m.de_id = new.a_id and m.a_id = new.de_id and m.texto = respuesta
      and m.id > coalesce(anterior, 0)
  ) then
    insert into public.mensajes (de_id, a_id, texto) values (new.a_id, new.de_id, respuesta);
  end if;
  return new;
end;
$$;
revoke execute on function public.bot_contesta() from public, anon, authenticated;

create trigger mensajes_bot_contesta
  after insert on public.mensajes
  for each row execute function public.bot_contesta();

-- ---------------------------------------------------------------------------
-- Grupos de bots: aceptan las solicitudes si quedan plazas.
-- ---------------------------------------------------------------------------
create or replace function public.bot_acepta_grupo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.grupos;
begin
  if new.estado <> 'pendiente' then
    return new;
  end if;
  select * into g from public.grupos where id = new.grupo_id;
  if public.es_bot(g.creador_id)
     and (select count(*) from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro') < g.plazas then
    update public.grupo_miembros set estado = 'miembro'
    where grupo_id = new.grupo_id and usuario_id = new.usuario_id;
    insert into public.grupo_mensajes (grupo_id, de_id, texto)
    values (g.id, g.creador_id,
      '🤖 ¡Bienvenido al grupo! Este grupo es de prueba y lo llevan bots: sirve para ver cómo funciona el chat de grupo.');
  end if;
  return new;
end;
$$;
revoke execute on function public.bot_acepta_grupo() from public, anon, authenticated;

create trigger grupo_miembros_bot_acepta
  after insert on public.grupo_miembros
  for each row execute function public.bot_acepta_grupo();

-- ---------------------------------------------------------------------------
-- Descubrir y conexiones: devuelven la marca de bot.
-- ---------------------------------------------------------------------------
drop function if exists public.descubrir_perfiles(int);

create function public.descubrir_perfiles(p_limite int default 30)
returns table (
  id                uuid,
  usuario           text,
  edad_tramo        text,
  descripcion       text,
  idiomas           text[],
  modo              text,
  ritmo             text,
  ruta_id           text,
  semana_inicio     date,
  paradas           text[],
  busca             text,
  semanas_coincidencia int,
  idiomas_comunes   text[],
  puntuacion        int,
  cerca_hoy         boolean,
  es_bot            boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles where id = (select auth.uid())
  ), candidatos as (
    select
      p.*,
      public.semanas_coincidencia(yo.fecha_inicio, yo.dias, p.fecha_inicio, p.dias) as coincide,
      array(select unnest(p.idiomas) intersect select unnest(yo.idiomas)) as comunes,
      (p.ritmo = yo.ritmo) as mismo_ritmo,
      (p.modo = yo.modo) as mismo_modo,
      cardinality(array(select unnest(p.paradas) intersect select unnest(yo.paradas))) as paradas_comunes,
      public.cerca_hoy(yo.id, p.id) as cerca
    from public.perfiles p, yo
    where p.ruta_id = yo.ruta_id
      and public.puede_ver(yo.id, p.id)
      and (p.fecha_inicio is null or p.fecha_inicio + p.dias >= current_date)
      and not exists (
        select 1 from public.interacciones i where i.de_id = yo.id and i.a_id = p.id
      )
  )
  select
    c.id, c.usuario, public.tramo_edad(c.edad), c.descripcion, c.idiomas,
    c.modo, c.ritmo, c.ruta_id, date_trunc('week', c.fecha_inicio)::date,
    c.paradas, c.busca, c.coincide, c.comunes,
    least(99,
      10
      + least(c.coincide, 4) * 10
      + case when cardinality(c.comunes) > 0 then 20 else 0 end
      + case when c.mismo_ritmo then 15 else 0 end
      + case when c.mismo_modo then 10 else 0 end
      + least(c.paradas_comunes, 2) * 2
    )::int as puntuacion,
    c.cerca,
    c.es_bot
  from candidatos c
  -- Primero quien está hoy cerca (con idioma común), luego el resto.
  order by (cardinality(c.comunes) > 0) desc, c.cerca desc, puntuacion desc, c.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 30), 1), 50);
$$;
revoke all on function public.descubrir_perfiles(int) from public, anon;
grant execute on function public.descubrir_perfiles(int) to authenticated;

-- ---------------------------------------------------------------------------
-- Mis conexiones: añade la etapa de hoy (solo si la marcó hoy)
-- ---------------------------------------------------------------------------
drop function if exists public.mis_conexiones();

create function public.mis_conexiones()
returns table (
  id               uuid,
  usuario          text,
  edad             smallint,
  descripcion      text,
  idiomas          text[],
  modo             text,
  ritmo            text,
  ruta_id          text,
  fecha_inicio     date,
  dias             smallint,
  conectados_desde timestamptz,
  etapa_hoy        smallint,
  es_bot           boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, p.edad, p.descripcion, p.idiomas, p.modo, p.ritmo,
         p.ruta_id, p.fecha_inicio, p.dias,
         greatest(mio.creado_en, suyo.creado_en),
         public.etapa_de_hoy(p.id),
         p.es_bot
  from public.interacciones mio
  join public.interacciones suyo
    on suyo.de_id = mio.a_id and suyo.a_id = mio.de_id and suyo.tipo = 'juntos'
  join public.perfiles p on p.id = mio.a_id
  where mio.de_id = (select auth.uid())
    and mio.tipo = 'juntos'
    and public.puede_ver(mio.de_id, p.id)
    and public.son_conexion(mio.de_id, p.id)
  order by 11 desc;
$$;
revoke all on function public.mis_conexiones() from public, anon;
grant execute on function public.mis_conexiones() to authenticated;
