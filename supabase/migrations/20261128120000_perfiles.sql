-- =============================================================================
-- Compostela Match · Fase 2 · Perfiles, consentimientos, fotos y derechos RGPD
--
-- Principios:
--   * Nada es legible por defecto. Cada tabla tiene RLS y permisos explícitos.
--   * El perfil completo solo lo ve su dueño. Los demás ven una versión
--     reducida a través de `descubrir_perfiles()`: sin fecha exacta de salida,
--     sin origen y sin datos sensibles.
--   * Mayores de 18 años, también en la base de datos.
--   * El motivo "espiritual" es un dato de categoría especial (RGPD art. 9):
--     solo se puede guardar con consentimiento explícito registrado.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------

create or replace function public.tocar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------

create table public.perfiles (
  id              uuid primary key references auth.users (id) on delete cascade,

  -- Quién eres
  usuario         text not null
                  check (char_length(usuario) between 3 and 24)
                  check (usuario ~ '^[[:alnum:]_.-]+$'),
  edad            smallint not null check (edad between 18 and 99),
  genero          text not null default 'sin-decir'
                  check (genero in ('hombre', 'mujer', 'no-binario', 'sin-decir')),
  -- Ruta dentro del bucket privado `fotos`; nunca una URL pública.
  foto_path       text check (foto_path is null or foto_path like id::text || '/%'),
  descripcion     text not null default '' check (char_length(descripcion) <= 240),
  idiomas         text[] not null default '{es}'
                  check (cardinality(idiomas) between 1 and 9)
                  check (idiomas <@ array['es', 'gl', 'en', 'fr', 'de', 'it', 'pt', 'eu', 'ca']),
  origen          text not null default '' check (char_length(origen) <= 40),

  -- Cómo caminas
  modo            text not null default 'pie' check (modo in ('pie', 'bici')),
  ritmo           text not null default 'moderado'
                  check (ritmo in ('tranquilo', 'moderado', 'rapido')),
  dias            smallint not null default 20 check (dias between 5 and 45),
  fecha_inicio    date,
  ruta_id         text not null default 'frances' check (char_length(ruta_id) <= 40),
  etapa           smallint not null default 1 check (etapa between 1 and 200),
  alojamiento     text not null default 'indiferente'
                  check (alojamiento in ('albergue-municipal', 'albergue-privado', 'hostal', 'indiferente')),

  -- Cómo eres
  motivo          text not null default 'desconectar'
                  check (motivo in ('espiritual', 'deporte', 'desconectar', 'cultura', 'reto', 'social', 'proceso')),
  sociabilidad    text not null default 'equilibrio'
                  check (sociabilidad in ('charlar', 'equilibrio', 'silencio')),
  madrugar        text not null default 'normal' check (madrugar in ('amanecer', 'normal', 'tarde')),
  noche           text not null default 'cana' check (noche in ('cama', 'cana', 'explorar')),

  -- Qué buscas
  paradas         text[] not null default '{}'
                  check (paradas <@ array['comer', 'beber', 'fotos', 'historia']),
  busca           text not null default 'ambos' check (busca in ('personas', 'grupo', 'ambos')),

  -- Privacidad: un perfil oculto no aparece en Descubrir.
  visible         boolean not null default true,

  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now()
);

comment on table public.perfiles is
  'Perfil de cada usuario. Solo lo lee y edita su dueño; los demás usan descubrir_perfiles().';

-- Nombres de usuario únicos sin distinguir mayúsculas.
create unique index perfiles_usuario_unico on public.perfiles (lower(usuario));
-- Para Descubrir: perfiles visibles de una ruta.
create index perfiles_ruta_visible on public.perfiles (ruta_id) where visible;

create trigger perfiles_actualizado
  before update on public.perfiles
  for each row execute function public.tocar_actualizado();

-- ---------------------------------------------------------------------------
-- Consentimientos (RGPD): qué aceptó cada usuario, qué versión y cuándo.
-- Es un registro histórico: no se edita, se añade una fila nueva.
-- ---------------------------------------------------------------------------

create table public.consentimientos (
  id           bigint generated always as identity primary key,
  usuario_id   uuid not null references auth.users (id) on delete cascade,
  tipo         text not null check (tipo in ('terminos', 'privacidad', 'datos_sensibles')),
  version      text not null check (char_length(version) between 1 and 20),
  aceptado     boolean not null,
  registrado_en timestamptz not null default now()
);

create index consentimientos_usuario on public.consentimientos (usuario_id, tipo, registrado_en desc);

comment on table public.consentimientos is
  'Historial de consentimientos. La última fila de cada tipo es la vigente.';

-- ¿El usuario tiene vigente el consentimiento de este tipo?
create or replace function public.tiene_consentimiento(uid uuid, tipo_buscado text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select c.aceptado
    from public.consentimientos c
    where c.usuario_id = uid and c.tipo = tipo_buscado
    order by c.registrado_en desc, c.id desc
    limit 1
  ), false);
$$;

revoke all on function public.tiene_consentimiento(uuid, text) from public, anon, authenticated;

-- Datos de categoría especial: sin consentimiento explícito no se guardan.
create or replace function public.exigir_consentimiento_sensible()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.motivo = 'espiritual'
     and not public.tiene_consentimiento(new.id, 'datos_sensibles') then
    raise exception 'Para indicar un motivo religioso o espiritual hace falta tu consentimiento explícito.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger perfiles_dato_sensible
  before insert or update of motivo on public.perfiles
  for each row execute function public.exigir_consentimiento_sensible();

-- Si se retira el consentimiento, el dato sensible se borra en el acto.
create or replace function public.al_retirar_consentimiento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo = 'datos_sensibles' and not new.aceptado then
    update public.perfiles
       set motivo = 'desconectar'
     where id = new.usuario_id and motivo = 'espiritual';
  end if;
  return new;
end;
$$;

create trigger consentimientos_retirada
  after insert on public.consentimientos
  for each row execute function public.al_retirar_consentimiento();

-- ---------------------------------------------------------------------------
-- Permisos y RLS
-- ---------------------------------------------------------------------------

alter table public.perfiles enable row level security;
alter table public.consentimientos enable row level security;

-- Sin sesión no se accede a nada.
revoke all on public.perfiles from anon, authenticated;
revoke all on public.consentimientos from anon, authenticated;

grant select, insert, delete on public.perfiles to authenticated;
-- El id y las fechas de control no se pueden cambiar desde la app.
grant update (
  usuario, edad, genero, foto_path, descripcion, idiomas, origen,
  modo, ritmo, dias, fecha_inicio, ruta_id, etapa, alojamiento,
  motivo, sociabilidad, madrugar, noche, paradas, busca, visible
) on public.perfiles to authenticated;

grant select, insert on public.consentimientos to authenticated;

create policy "perfil: el dueño lo lee"
  on public.perfiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "perfil: el dueño lo crea"
  on public.perfiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "perfil: el dueño lo edita"
  on public.perfiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "perfil: el dueño lo borra"
  on public.perfiles for delete to authenticated
  using ((select auth.uid()) = id);

create policy "consentimiento: el dueño lo lee"
  on public.consentimientos for select to authenticated
  using ((select auth.uid()) = usuario_id);

create policy "consentimiento: el dueño lo registra"
  on public.consentimientos for insert to authenticated
  with check ((select auth.uid()) = usuario_id);

-- ---------------------------------------------------------------------------
-- Descubrir: la cara pública de los perfiles
-- ---------------------------------------------------------------------------

-- Devuelve solo lo imprescindible para decidir si caminar con alguien.
-- No incluye: origen, motivo (dato sensible), fecha exacta (solo la semana),
-- alojamiento ni hábitos. Solo perfiles visibles y nunca el propio.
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
    and p.visible
    and p.id <> (select auth.uid())
    and (p_ruta_id is null or p.ruta_id = p_ruta_id)
  order by p.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 100);
$$;

revoke all on function public.descubrir_perfiles(text, int) from public, anon;
grant execute on function public.descubrir_perfiles(text, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Derechos RGPD: acceso/portabilidad y supresión
-- ---------------------------------------------------------------------------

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
    'perfil', (
      select to_jsonb(p) from public.perfiles p where p.id = (select auth.uid())
    ),
    'consentimientos', coalesce((
      select jsonb_agg(to_jsonb(c) order by c.registrado_en)
      from public.consentimientos c where c.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;

revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;

-- Borra la cuenta y, en cascada, perfil y consentimientos. Las fotos se
-- borran antes desde la app con la API de Storage (Supabase no permite
-- borrarlas con SQL); además una política impide que queden huérfanas
-- accesibles: al no existir el perfil, nadie más puede leerlas.
create or replace function public.borrar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

-- ---------------------------------------------------------------------------
-- Fotos (Storage): bucket privado, una carpeta por usuario
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 1048576, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "fotos: el dueño sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "fotos: el dueño reemplaza las suyas"
  on storage.objects for update to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "fotos: el dueño borra las suyas"
  on storage.objects for delete to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ¿La carpeta corresponde a un perfil visible? Es security definer porque la
-- RLS de `perfiles` oculta los perfiles ajenos a quien consulta.
create or replace function public.carpeta_de_perfil_visible(carpeta text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles p
    where p.id::text = carpeta and p.visible
  );
$$;

revoke all on function public.carpeta_de_perfil_visible(text) from public, anon;
grant execute on function public.carpeta_de_perfil_visible(text) to authenticated;

-- Se ven las propias y las de perfiles visibles. Al ocultar o borrar el
-- perfil, su foto deja de ser accesible para los demás.
create policy "fotos: lectura propia o de perfiles visibles"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'fotos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.carpeta_de_perfil_visible((storage.foldername(name))[1])
    )
  );
