-- =============================================================================
-- Compostela Match · Fase 3A · Comunidad segura
--   * Bloqueos: si A bloquea a B, ninguno ve al otro.
--   * Denuncias con moderación y ocultación preventiva.
--   * Fecha de nacimiento: la edad la calcula el servidor.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Moderación: quién modera y estado de cada perfil
-- ---------------------------------------------------------------------------
create table public.moderadores (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  creado_en  timestamptz not null default now()
);
alter table public.moderadores enable row level security;
revoke all on public.moderadores from anon, authenticated;
-- Nadie se nombra moderador desde la app: se hace a mano con SQL.

create or replace function public.es_moderador(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.moderadores m where m.usuario_id = uid);
$$;
revoke all on function public.es_moderador(uuid) from public, anon, authenticated;

-- Oculto por moderación: distinto de `visible`, que controla el usuario. El
-- usuario no puede cambiarlo (no tiene permiso sobre la columna).
alter table public.perfiles
  add column oculto_por_moderacion boolean not null default false;

-- ---------------------------------------------------------------------------
-- Fecha de nacimiento: la edad la calcula el servidor
-- ---------------------------------------------------------------------------
alter table public.perfiles add column fecha_nacimiento date
  check (fecha_nacimiento is null or fecha_nacimiento > date '1900-01-01');

grant insert (fecha_nacimiento) on public.perfiles to authenticated;
grant update (fecha_nacimiento) on public.perfiles to authenticated;

create or replace function public.calcular_edad()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha_nacimiento is not null then
    if new.fecha_nacimiento > (current_date - interval '18 years')::date then
      raise exception 'Hay que tener al menos 18 años.' using errcode = 'check_violation';
    end if;
    new.edad := extract(year from age(current_date, new.fecha_nacimiento))::smallint;
  end if;
  return new;
end;
$$;
revoke execute on function public.calcular_edad() from public, anon, authenticated;

create trigger perfiles_edad
  before insert or update of fecha_nacimiento, edad on public.perfiles
  for each row execute function public.calcular_edad();

-- ---------------------------------------------------------------------------
-- Bloqueos
-- ---------------------------------------------------------------------------
create table public.bloqueos (
  bloqueador_id uuid not null references auth.users (id) on delete cascade,
  bloqueado_id  uuid not null references auth.users (id) on delete cascade,
  creado_en     timestamptz not null default now(),
  primary key (bloqueador_id, bloqueado_id),
  check (bloqueador_id <> bloqueado_id)
);
create index bloqueos_bloqueado on public.bloqueos (bloqueado_id);

alter table public.bloqueos enable row level security;
revoke all on public.bloqueos from anon, authenticated;
grant select, delete on public.bloqueos to authenticated;
grant insert (bloqueador_id, bloqueado_id) on public.bloqueos to authenticated;

create policy "bloqueo: veo los míos"
  on public.bloqueos for select to authenticated
  using ((select auth.uid()) = bloqueador_id);
create policy "bloqueo: bloqueo yo"
  on public.bloqueos for insert to authenticated
  with check ((select auth.uid()) = bloqueador_id);
create policy "bloqueo: desbloqueo yo"
  on public.bloqueos for delete to authenticated
  using ((select auth.uid()) = bloqueador_id);

-- ¿Hay bloqueo en cualquier dirección entre a y b?
create or replace function public.hay_bloqueo(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.bloqueos
    where (bloqueador_id = a and bloqueado_id = b)
       or (bloqueador_id = b and bloqueado_id = a)
  );
$$;
revoke all on function public.hay_bloqueo(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Denuncias
-- ---------------------------------------------------------------------------
create table public.denuncias (
  id             bigint generated always as identity primary key,
  denunciante_id uuid not null references auth.users (id) on delete cascade,
  -- Si se borra la cuenta denunciada, la denuncia se conserva (sin el id)
  -- para poder detectar reincidencias de comportamiento.
  denunciado_id  uuid references auth.users (id) on delete set null,
  motivo         text not null
                 check (motivo in ('menor', 'acoso', 'contenido_sexual', 'suplantacion', 'spam', 'peligro', 'otro')),
  detalle        text not null default '' check (char_length(detalle) <= 500),
  estado         text not null default 'pendiente'
                 check (estado in ('pendiente', 'confirmada', 'descartada')),
  creado_en      timestamptz not null default now(),
  revisado_en    timestamptz,
  check (denunciante_id <> denunciado_id)
);
create index denuncias_pendientes on public.denuncias (creado_en) where estado = 'pendiente';
create index denuncias_denunciado on public.denuncias (denunciado_id);
-- Una denuncia abierta por pareja: repetirla no suma.
create unique index denuncias_una_abierta
  on public.denuncias (denunciante_id, denunciado_id) where estado = 'pendiente';

alter table public.denuncias enable row level security;
revoke all on public.denuncias from anon, authenticated;
grant select on public.denuncias to authenticated;
grant insert (denunciante_id, denunciado_id, motivo, detalle) on public.denuncias to authenticated;

create policy "denuncia: veo las mías"
  on public.denuncias for select to authenticated
  using ((select auth.uid()) = denunciante_id);
create policy "denuncia: denuncio yo"
  on public.denuncias for insert to authenticated
  with check ((select auth.uid()) = denunciante_id);

-- Límite anti-abuso y ocultación preventiva.
create or replace function public.al_denunciar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recientes int;
  distintos int;
begin
  new.estado := 'pendiente';
  new.creado_en := now();

  select count(*) into recientes
  from public.denuncias
  where denunciante_id = new.denunciante_id and creado_en > now() - interval '24 hours';
  if recientes >= 10 then
    raise exception 'Has enviado muchas denuncias hoy. Si es urgente, llama al 112.'
      using errcode = 'P0001';
  end if;

  -- Posible menor: se oculta al momento hasta que lo revise un moderador.
  if new.motivo = 'menor' then
    update public.perfiles set oculto_por_moderacion = true where id = new.denunciado_id;
  end if;

  -- Tres personas distintas con denuncias abiertas: ocultación preventiva.
  select count(distinct denunciante_id) + 1 into distintos
  from public.denuncias
  where denunciado_id = new.denunciado_id and estado = 'pendiente'
    and denunciante_id <> new.denunciante_id;
  if distintos >= 3 then
    update public.perfiles set oculto_por_moderacion = true where id = new.denunciado_id;
  end if;

  return new;
end;
$$;
revoke execute on function public.al_denunciar() from public, anon, authenticated;

create trigger denuncias_alta
  before insert on public.denuncias
  for each row execute function public.al_denunciar();

-- Revisión por un moderador: confirma (y puede suspender) o descarta (y
-- restaura el perfil si no quedan denuncias abiertas).
create or replace function public.moderar_denuncia(p_id bigint, p_estado text, p_suspender boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  d public.denuncias;
begin
  if not public.es_moderador((select auth.uid())) then
    raise exception 'Solo para moderadores' using errcode = 'insufficient_privilege';
  end if;
  if p_estado not in ('confirmada', 'descartada') then
    raise exception 'Estado no válido' using errcode = 'check_violation';
  end if;

  update public.denuncias set estado = p_estado, revisado_en = now()
  where id = p_id returning * into d;
  if d.id is null then
    raise exception 'No existe la denuncia' using errcode = 'no_data_found';
  end if;

  if p_estado = 'confirmada' and p_suspender then
    update public.perfiles set oculto_por_moderacion = true where id = d.denunciado_id;
  elsif p_estado = 'descartada' and not exists (
    select 1 from public.denuncias
    where denunciado_id = d.denunciado_id and estado in ('pendiente', 'confirmada')
  ) then
    update public.perfiles set oculto_por_moderacion = false where id = d.denunciado_id;
  end if;
end;
$$;
revoke all on function public.moderar_denuncia(bigint, text, boolean) from public, anon;
grant execute on function public.moderar_denuncia(bigint, text, boolean) to authenticated;

-- Cola de moderación (solo moderadores).
create or replace function public.denuncias_pendientes()
returns table (id bigint, denunciado_id uuid, usuario text, motivo text, detalle text, creado_en timestamptz, total_abiertas bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.denunciado_id, p.usuario, d.motivo, d.detalle, d.creado_en,
         count(*) over (partition by d.denunciado_id)
  from public.denuncias d
  left join public.perfiles p on p.id = d.denunciado_id
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
  order by (d.motivo = 'menor') desc, d.creado_en;
$$;
revoke all on function public.denuncias_pendientes() from public, anon;
grant execute on function public.denuncias_pendientes() to authenticated;

-- ---------------------------------------------------------------------------
-- Descubrir: sin bloqueados ni perfiles ocultos por moderación
-- ---------------------------------------------------------------------------
create or replace function public.descubrir_perfiles(p_ruta_id text default null, p_limite int default 50)
returns table (
  id            uuid,
  usuario       text,
  edad          smallint,
  foto_path     text,
  descripcion   text,
  idiomas       text[],
  modo          text,
  ritmo         text,
  ruta_id       text,
  etapa         smallint,
  semana_inicio date,
  paradas       text[],
  busca         text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id, p.usuario, p.edad, p.foto_path, p.descripcion, p.idiomas,
    p.modo, p.ritmo, p.ruta_id, p.etapa,
    date_trunc('week', p.fecha_inicio)::date,
    p.paradas, p.busca
  from public.perfiles p
  where (select auth.uid()) is not null
    and exists (
      select 1 from public.perfiles yo
      where yo.id = (select auth.uid()) and yo.visible and not yo.oculto_por_moderacion
    )
    and public.tiene_consentimiento((select auth.uid()), 'terminos')
    and p.visible
    and not p.oculto_por_moderacion
    and p.id <> (select auth.uid())
    and not public.hay_bloqueo((select auth.uid()), p.id)
    and (p_ruta_id is null or p.ruta_id = p_ruta_id)
    and (p.fecha_inicio is null or p.fecha_inicio + p.dias >= current_date)
  order by p.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 100);
$$;
revoke all on function public.descubrir_perfiles(text, int) from public, anon;
grant execute on function public.descubrir_perfiles(text, int) to authenticated;

-- La exportación RGPD incluye ahora bloqueos y denuncias propias.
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
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
