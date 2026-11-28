-- =============================================================================
-- Compostela Match · Fase 3B · Descubrir real y conexiones
--   * La compatibilidad se calcula en el servidor: nadie descarga fechas
--     exactas ajenas para compararlas.
--   * A desconocidos: edad por tramos y sin etapa exacta.
--   * "Caminar juntos" mutuo = conexión. Solo entre conexiones se ve el
--     detalle (edad exacta, etapa, fecha de salida).
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Interacciones: lo que cada uno ha decidido sobre cada perfil
-- ---------------------------------------------------------------------------
create table public.interacciones (
  de_id     uuid not null references auth.users (id) on delete cascade,
  a_id      uuid not null references auth.users (id) on delete cascade,
  tipo      text not null check (tipo in ('juntos', 'pasar')),
  creado_en timestamptz not null default now(),
  primary key (de_id, a_id),
  check (de_id <> a_id)
);
create index interacciones_a on public.interacciones (a_id, tipo);

alter table public.interacciones enable row level security;
revoke all on public.interacciones from anon, authenticated;
-- Se escribe solo con las funciones de abajo, que comprueban visibilidad y
-- bloqueos. El usuario puede leer y deshacer las suyas.
grant select, delete on public.interacciones to authenticated;

create policy "interacción: veo las mías"
  on public.interacciones for select to authenticated
  using ((select auth.uid()) = de_id);
create policy "interacción: deshago las mías"
  on public.interacciones for delete to authenticated
  using ((select auth.uid()) = de_id);

-- Si se borra el perfil (sin borrar la cuenta), sus decisiones también: al
-- crear uno nuevo no reaparecen conexiones antiguas.
create or replace function public.al_borrar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.interacciones where de_id = old.id or a_id = old.id;
  return old;
end;
$$;
revoke execute on function public.al_borrar_perfil() from public, anon, authenticated;

create trigger perfiles_borran_interacciones
  after delete on public.perfiles
  for each row execute function public.al_borrar_perfil();

-- Candado por pareja: decidir y bloquear no se pisan entre sí.
create or replace function public.bloquear_pareja(a uuid, b uuid)
returns void
language sql
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtext(least(a, b)::text || greatest(a, b)::text));
$$;
revoke all on function public.bloquear_pareja(uuid, uuid) from public, anon, authenticated;

-- Un bloqueo deshace cualquier interacción en los dos sentidos.
create or replace function public.al_bloquear()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.bloquear_pareja(new.bloqueador_id, new.bloqueado_id);
  delete from public.interacciones
  where (de_id = new.bloqueador_id and a_id = new.bloqueado_id)
     or (de_id = new.bloqueado_id and a_id = new.bloqueador_id);
  return new;
end;
$$;
revoke execute on function public.al_bloquear() from public, anon, authenticated;

create trigger bloqueos_deshacen_interacciones
  after insert on public.bloqueos
  for each row execute function public.al_bloquear();

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------

-- ¿Puede `yo` ver a `otro`? Ambos participan, ninguno oculto ni bloqueado.
create or replace function public.puede_ver(yo uuid, otro uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select yo <> otro
    and exists (select 1 from public.perfiles p where p.id = yo and p.visible and not p.oculto_por_moderacion)
    and public.tiene_consentimiento(yo, 'terminos')
    and exists (select 1 from public.perfiles p where p.id = otro and p.visible and not p.oculto_por_moderacion)
    and public.tiene_consentimiento(otro, 'terminos')
    and not public.hay_bloqueo(yo, otro);
$$;

-- ¿Comparten ruta y el viaje del otro no ha terminado? Solo eso se puede
-- descubrir o elegir: nunca otras rutas ni viajes pasados.
create or replace function public.misma_ruta_vigente(yo uuid, otro uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles a, public.perfiles b
    where a.id = yo and b.id = otro and a.ruta_id = b.ruta_id
      and (b.fecha_inicio is null or b.fecha_inicio + b.dias >= current_date)
  );
$$;
revoke all on function public.misma_ruta_vigente(uuid, uuid) from public, anon, authenticated;

-- ¿Hay conexión mutua y sigue vigente? Caduca 7 días después de que termine
-- cualquiera de los dos viajes: el detalle no se puede seguir para siempre.
create or replace function public.son_conexion(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.interacciones where de_id = a and a_id = b and tipo = 'juntos')
     and exists (select 1 from public.interacciones where de_id = b and a_id = a and tipo = 'juntos')
     and not exists (
       select 1 from public.perfiles p
       where p.id in (a, b) and p.fecha_inicio is not null and p.fecha_inicio + p.dias + 7 < current_date
     );
$$;
revoke all on function public.son_conexion(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Límite de cambios de viaje: evita deducir fechas ajenas probando las propias
-- ---------------------------------------------------------------------------
alter table public.perfiles
  add column cambios_viaje smallint not null default 0,
  add column cambios_viaje_dia date;

create or replace function public.limitar_cambios_viaje()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha_inicio is distinct from old.fecha_inicio
     or new.dias is distinct from old.dias
     or new.ruta_id is distinct from old.ruta_id then
    if old.cambios_viaje_dia is distinct from current_date then
      new.cambios_viaje := 0;
      new.cambios_viaje_dia := current_date;
    end if;
    new.cambios_viaje := new.cambios_viaje + 1;
    if new.cambios_viaje > 5 then
      raise exception 'Has cambiado tu viaje muchas veces hoy. Vuelve a intentarlo mañana.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_cambios_viaje() from public, anon, authenticated;

create trigger perfiles_cambios_viaje
  before update of fecha_inicio, dias, ruta_id on public.perfiles
  for each row execute function public.limitar_cambios_viaje();
revoke all on function public.puede_ver(uuid, uuid) from public, anon, authenticated;

create or replace function public.tramo_edad(edad smallint)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when edad < 26 then '18-25'
    when edad < 36 then '26-35'
    when edad < 46 then '36-45'
    when edad < 56 then '46-55'
    when edad < 66 then '56-65'
    else '66+'
  end;
$$;

-- Semanas en que coinciden dos viajes. Se cuenta por semanas completas (de
-- lunes a domingo) a propósito: con días, cambiando las fechas propias se
-- podría deducir el día exacto de salida de otra persona.
create or replace function public.semanas_coincidencia(i1 date, d1 smallint, i2 date, d2 smallint)
returns int
language sql
immutable
set search_path = ''
as $$
  select case
    when i1 is null or i2 is null then 0
    else greatest(0, (
      least(date_trunc('week', i1 + d1 - 1)::date + 7, date_trunc('week', i2 + d2 - 1)::date + 7)
      - greatest(date_trunc('week', i1)::date, date_trunc('week', i2)::date)
    ) / 7)
  end;
$$;

-- ---------------------------------------------------------------------------
-- Descubrir (v3): compatibilidad en el servidor, datos a desconocidos reducidos
-- ---------------------------------------------------------------------------
drop function if exists public.descubrir_perfiles(text, int);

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
  puntuacion        int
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
    where p.ruta_id = yo.ruta_id
      and public.puede_ver(yo.id, p.id)
      and (p.fecha_inicio is null or p.fecha_inicio + p.dias >= current_date)
      -- Quien ya has visto (juntos o pasar) no se repite.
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
      + least(c.coincide, 4) * 10                       -- hasta 40: semanas juntos
      + case when cardinality(c.comunes) > 0 then 20 else 0 end  -- poder hablar
      + case when c.mismo_ritmo then 15 else 0 end
      + case when c.mismo_modo then 10 else 0 end
      + least(c.paradas_comunes, 2) * 2
    )::int as puntuacion
  from candidatos c
  -- Sin idioma común no hay compañía posible: se muestran al final.
  order by (cardinality(c.comunes) > 0) desc, puntuacion desc, c.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 30), 1), 50);
$$;
revoke all on function public.descubrir_perfiles(int) from public, anon;
grant execute on function public.descubrir_perfiles(int) to authenticated;

-- ---------------------------------------------------------------------------
-- Decidir sobre un perfil
-- ---------------------------------------------------------------------------
create or replace function public.decidir(p_otro uuid, p_tipo text)
returns boolean  -- true si ahora hay conexión mutua
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if p_tipo not in ('juntos', 'pasar') then
    raise exception 'Decisión no válida' using errcode = 'check_violation';
  end if;
  perform public.bloquear_pareja(yo, p_otro);
  if not public.puede_ver(yo, p_otro) or not public.misma_ruta_vigente(yo, p_otro) then
    raise exception 'Ese perfil ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if p_tipo = 'juntos' and (
    select count(*) from public.interacciones
    where de_id = yo and tipo = 'juntos' and creado_en > now() - interval '24 hours'
  ) >= 50 then
    raise exception 'Has elegido a mucha gente hoy. Vuelve mañana.' using errcode = 'P0001';
  end if;

  insert into public.interacciones (de_id, a_id, tipo)
  values (yo, p_otro, p_tipo)
  on conflict (de_id, a_id) do update set tipo = excluded.tipo, creado_en = now();

  return p_tipo = 'juntos' and exists (
    select 1 from public.interacciones
    where de_id = p_otro and a_id = yo and tipo = 'juntos'
  );
end;
$$;
revoke all on function public.decidir(uuid, text) from public, anon;
grant execute on function public.decidir(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Mis conexiones: aquí sí, el detalle (ya hay confianza mutua)
-- ---------------------------------------------------------------------------
create or replace function public.mis_conexiones()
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
  conectados_desde timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.usuario, p.edad, p.descripcion, p.idiomas, p.modo, p.ritmo,
         p.ruta_id, p.fecha_inicio, p.dias,
         greatest(mio.creado_en, suyo.creado_en)
  from public.interacciones mio
  join public.interacciones suyo
    on suyo.de_id = mio.a_id and suyo.a_id = mio.de_id and suyo.tipo = 'juntos'
  join public.perfiles p on p.id = mio.a_id
  where mio.de_id = (select auth.uid())
    and mio.tipo = 'juntos'
    -- Ambos visibles, sin moderación, con términos y sin bloqueos; y vigente.
    and public.puede_ver(mio.de_id, p.id)
    and public.son_conexion(mio.de_id, p.id)
  order by 11 desc;
$$;
revoke all on function public.mis_conexiones() from public, anon;
grant execute on function public.mis_conexiones() to authenticated;

-- ¿Qué fotos puede ver `yo`? Las usa la Edge Function que firma URLs cortas.
create or replace function public.fotos_visibles(p_ids uuid[])
returns table (id uuid, foto_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.foto_path
  from public.perfiles p
  where p.id = any (p_ids[1:50])
    and p.foto_path is not null
    and public.puede_ver((select auth.uid()), p.id)
    and (public.misma_ruta_vigente((select auth.uid()), p.id)
         or public.son_conexion((select auth.uid()), p.id));
$$;
revoke all on function public.fotos_visibles(uuid[]) from public, anon;
grant execute on function public.fotos_visibles(uuid[]) to authenticated;

-- La exportación RGPD incluye ahora las interacciones propias.
create or replace function public.exportar_mis_datos()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'exportado_en', now(),
    'cuenta', (
      select jsonb_build_object('id', u.id, 'email', u.email, 'creada_en', u.created_at)
      from auth.users u where u.id = (select auth.uid())
    ),
    'perfil', (select to_jsonb(p) from public.perfiles p where p.id = (select auth.uid())),
    'consentimientos', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.id)
      from public.consentimientos c where c.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'bloqueos', coalesce((
      select jsonb_agg(jsonb_build_object('bloqueado_id', b.bloqueado_id, 'creado_en', b.creado_en))
      from public.bloqueos b where b.bloqueador_id = (select auth.uid())
    ), '[]'::jsonb),
    'denuncias_enviadas', coalesce((
      select jsonb_agg(jsonb_build_object('motivo', d.motivo, 'detalle', d.detalle, 'estado', d.estado, 'creado_en', d.creado_en))
      from public.denuncias d where d.denunciante_id = (select auth.uid())
    ), '[]'::jsonb),
    'decisiones', coalesce((
      select jsonb_agg(jsonb_build_object('sobre', i.a_id, 'tipo', i.tipo, 'creado_en', i.creado_en))
      from public.interacciones i where i.de_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
