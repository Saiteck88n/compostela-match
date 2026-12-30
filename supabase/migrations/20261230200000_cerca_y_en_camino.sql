-- =============================================================================
-- Descubre: gente cerca, quién ya está en el Camino y quién ya no está
--
-- 1. Cerca de mí (p_cerca). El móvil calcula con su GPS en qué zona de la ruta
--    está (bloques fijos de 3 tramos) y manda SOLO la ruta y el número de zona:
--    ni coordenadas ni el tramo.
--      * Hay que activarlo, dura 6 horas y se puede quitar al momento.
--      * Es recíproco: solo encuentra a quien también lo tiene activado y está
--        en la misma zona. No se dice cuál.
--      * El servidor no puede comprobar la zona que se manda. Por eso los bloques
--        son fijos (probando no se afina más que la zona) y hace falta estar de
--        viaje, ser tu ruta, una cuenta de más de un día y como mucho 2 zonas en
--        24 horas. Con varias cuentas aún se podría llegar a saber la zona.
-- 2. En camino o planificando (p_estado), por semanas: el día no se revela.
-- 3. No sale quien ha terminado, quien ya salió (en semanas anteriores) y lleva más de 7 días sin
--    abrir la app, ni el resto si lleva más de 60. Al volver a abrirla, salen.
-- =============================================================================

alter table public.perfiles
  add column cerca_ruta text,
  add column cerca_zona smallint,
  add column cerca_en timestamptz,
  -- Ventana de 24 horas del límite: cuándo empezó y cuántas zonas lleva.
  add column cerca_ventana timestamptz,
  add column cerca_cambios smallint not null default 0;
-- La app no puede escribirlas: los permisos de alta y de cambio van por columna.

-- Como en 20261228100000_otro_camino.sql, sin contar las columnas nuevas.
create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  ignorar constant text[] := array['etapa_hoy', 'etapa_hoy_dia', 'cambios_etapa_hoy', 'actualizado_en',
                                   'aviso_mensajes', 'aviso_grupos', 'aviso_conexiones', 'aviso_actividad',
                                   'verificado', 'verificado_foto', 'fechas_cambiadas_dia',
                                   'cerca_ruta', 'cerca_zona', 'cerca_en', 'cerca_ventana', 'cerca_cambios'];
begin
  if (to_jsonb(new) - ignorar) is distinct from (to_jsonb(old) - ignorar) then
    new.actualizado_en := now();
  end if;
  return new;
end;
$$;

-- Activa «cerca de mí» en una zona o lo quita (null).
create function public.marcar_cerca(p_ruta text, p_zona int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  mio public.perfiles;
  sigue boolean;
  usadas int;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  select * into mio from public.perfiles where id = yo for update;
  if mio.id is null then
    raise exception 'Completa tu perfil' using errcode = 'insufficient_privilege';
  end if;
  if p_ruta is null or p_zona is null then
    -- Quitarlo siempre se puede; el límite no se reinicia.
    update public.perfiles set cerca_ruta = null, cerca_zona = null, cerca_en = null where id = yo;
    return;
  end if;
  if not public.puede_participar(yo) then
    raise exception 'No puedes usar esta función ahora' using errcode = 'insufficient_privilege';
  end if;
  if p_zona not between 0 and 66 or p_ruta <> mio.ruta_id then
    raise exception 'Zona no válida' using errcode = 'check_violation';
  end if;
  if not public.de_viaje_hoy(yo) then
    raise exception 'Podrás buscar gente cerca cuando estés haciendo el Camino.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from auth.users u where u.id = yo and u.created_at <= now() - interval '24 hours') then
    raise exception 'Podrás buscar gente cerca un día después de crear tu cuenta.' using errcode = 'P0001';
  end if;
  sigue := coalesce(mio.cerca_ventana > now() - interval '24 hours', false);
  usadas := case when sigue then mio.cerca_cambios else 0 end;
  -- Seguir en la misma zona no gasta.
  if mio.cerca_en is null or mio.cerca_ruta is distinct from p_ruta or mio.cerca_zona is distinct from p_zona or not sigue then
    if usadas >= 2 then
      raise exception 'Ya has buscado gente cerca en 2 zonas en las últimas 24 horas. Vuelve a intentarlo más tarde.' using errcode = 'P0001';
    end if;
    usadas := usadas + 1;
  end if;
  update public.perfiles
  set cerca_ruta = p_ruta, cerca_zona = p_zona, cerca_en = now(),
      cerca_ventana = case when sigue then cerca_ventana else now() end, cerca_cambios = usadas
  where id = yo;
end;
$$;
revoke all on function public.marcar_cerca(text, int) from public, anon;
grant execute on function public.marcar_cerca(text, int) to authenticated;

create function public.estan_cerca(a public.perfiles, b public.perfiles)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    a.cerca_en > now() - interval '6 hours' and b.cerca_en > now() - interval '6 hours'
    and a.cerca_ruta = b.cerca_ruta and a.cerca_zona = b.cerca_zona, false);
$$;
revoke all on function public.estan_cerca(public.perfiles, public.perfiles) from public, anon, authenticated;

-- ¿Tiene sentido enseñar a esta persona hoy? No dice nada de quien no sale.
create function public.sigue_en_camino(p public.perfiles)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (p.fecha_inicio is null or p.fecha_inicio + p.dias >= public.hoy())
    and (p.es_bot or p.ultima_actividad >= public.hoy()
      -- Por semanas: si cambiara el mismo día de la salida, se sabría la fecha exacta.
      - case when date_trunc('week', p.fecha_inicio) < date_trunc('week', public.hoy()) then 7 else 60 end);
$$;
revoke all on function public.sigue_en_camino(public.perfiles) from public, anon, authenticated;

drop function public.descubrir_perfiles(int, text, text[], text, text, text[], text[]);
create function public.descubrir_perfiles(
  p_limite  int default 50,
  p_genero  text default null,
  p_edades  text[] default null,
  p_modo    text default null,
  p_ritmo   text default null,
  p_idiomas text[] default null,
  p_ritmos  text[] default null,
  p_cerca   boolean default false,
  p_estado  text default null
)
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
      cardinality(array(select unnest(p.paradas) intersect select unnest(yo.paradas))) as paradas_comunes
    from public.perfiles p, yo
    where public.puede_ver(yo.id, p.id)
      and p.inactiva_desde is null
      and public.sigue_en_camino(p)
      -- Filtros: sin valor (o con la lista vacía) no quitan a nadie.
      and (p_genero is null or (
        p_genero in ('mujer', 'hombre')
        and p.genero = p_genero
        and p.en_filtro_genero is true
        and p.genero_desde <= now() - interval '30 days'
      ))
      and (coalesce(cardinality(p_edades), 0) = 0 or public.tramo_edad(p.edad) = any (p_edades))
      and (p_modo is null or p.modo = p_modo)
      and (p_ritmo is null or p.ritmo = p_ritmo)
      and (coalesce(cardinality(p_ritmos), 0) = 0 or p.ritmo = any (p_ritmos))
      and (coalesce(cardinality(p_idiomas), 0) = 0 or p.idiomas && p_idiomas)
      -- Cerca: solo si las dos personas lo tienen activado ahora mismo.
      and (p_cerca is not true or public.estan_cerca(yo, p))
      -- Por semanas, como lo que ya se ve: el día exacto de salida no se revela.
      -- Quien sale esta semana cuenta en los dos.
      and (p_estado is null
        or (p_estado = 'en-camino' and date_trunc('week', p.fecha_inicio) <= date_trunc('week', public.hoy()))
        or (p_estado = 'planificando' and (p.fecha_inicio is null
            or date_trunc('week', p.fecha_inicio) >= date_trunc('week', public.hoy()))))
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
    false,
    c.es_bot
  from candidatos c
  -- Primero tu ruta; luego el resto, por afinidad.
  order by (c.ruta_id = (select ruta_id from yo)) desc, (cardinality(c.comunes) > 0) desc,
           puntuacion desc, c.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 80);
$$;
revoke all on function public.descubrir_perfiles(int, text, text[], text, text, text[], text[], boolean, text) from public, anon;
grant execute on function public.descubrir_perfiles(int, text, text[], text, text, text[], text[], boolean, text) to authenticated;

-- El recuento de la ruta cuenta a la misma gente que se puede encontrar.
create or replace function public.recuento_ruta()
returns table (en_ruta int, coinciden int)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles
    where id = (select auth.uid()) and public.puede_participar(id)
  )
  select
    public.tramo_recuento(count(*)),
    public.tramo_recuento(count(*) filter (
      where public.semanas_coincidencia(yo.fecha_inicio, yo.dias, p.fecha_inicio, p.dias) > 0))
  from public.perfiles p, yo
  where p.ruta_id = yo.ruta_id
    and p.id <> yo.id
    and not p.es_bot
    and p.visible
    and not p.oculto_por_moderacion
    and public.tiene_consentimiento(p.id, 'terminos')
    and public.sigue_en_camino(p);
$$;
revoke all on function public.recuento_ruta() from public, anon;
grant execute on function public.recuento_ruta() to authenticated;

-- La zona se borra cuando deja de servir, y el límite a las 24 horas.
create function public.purgar_cerca()
returns int
language sql
security definer
set search_path = ''
as $$
  with borradas as (
    update public.perfiles
    set cerca_ruta = case when cerca_en >= now() - interval '6 hours' then cerca_ruta end,
        cerca_zona = case when cerca_en >= now() - interval '6 hours' then cerca_zona end,
        cerca_en = case when cerca_en >= now() - interval '6 hours' then cerca_en end,
        cerca_cambios = case when cerca_ventana >= now() - interval '24 hours' then cerca_cambios else 0 end,
        cerca_ventana = case when cerca_ventana >= now() - interval '24 hours' then cerca_ventana end
    where cerca_en < now() - interval '6 hours' or cerca_ventana < now() - interval '24 hours'
    returning 1
  )
  select count(*)::int from borradas;
$$;
revoke all on function public.purgar_cerca() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-cerca', '7 * * * *', 'select public.purgar_cerca()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: programa purgar_cerca() de otra forma (%).', sqlerrm;
end $$;
