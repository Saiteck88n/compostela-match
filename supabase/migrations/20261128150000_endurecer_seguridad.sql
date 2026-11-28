-- =============================================================================
-- Compostela Match · Endurecimiento tras la revisión de seguridad de la fase 2
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Fotos: nadie puede leer (ni firmar URLs de) fotos ajenas.
--
-- Antes, cualquier usuario podía crear con createSignedUrl un enlace a la foto
-- de otro con la caducidad que quisiera (años) y seguía funcionando aunque el
-- perfil se ocultara. Ahora solo el dueño lee su carpeta. Cuando Descubre
-- muestre fotos reales (fase 3), las URLs las emitirá el servidor, comprobando
-- la visibilidad y con caducidad corta.
-- ---------------------------------------------------------------------------
drop policy if exists "fotos: lectura propia o de perfiles visibles" on storage.objects;
drop function if exists public.carpeta_de_perfil_visible(text);

create policy "fotos: el dueño lee las suyas"
  on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- La foto debe ser un .jpg dentro de la carpeta del usuario.
alter table public.perfiles drop constraint if exists perfiles_foto_path_check;
alter table public.perfiles add constraint perfiles_foto_path_check
  check (foto_path is null or foto_path ~ ('^' || id::text || '/[A-Za-z0-9_-]{1,64}\.jpg$'));

-- ---------------------------------------------------------------------------
-- 2. Fechas de control: las pone siempre la base de datos.
-- ---------------------------------------------------------------------------
revoke insert on public.perfiles from authenticated;
grant insert (
  id, usuario, edad, genero, foto_path, descripcion, idiomas, origen,
  modo, ritmo, dias, fecha_inicio, ruta_id, etapa, alojamiento,
  motivo, sociabilidad, madrugar, noche, paradas, busca, visible
) on public.perfiles to authenticated;

create or replace function public.fijar_fechas_alta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.creado_en := now();
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger perfiles_fechas_alta
  before insert on public.perfiles
  for each row execute function public.fijar_fechas_alta();

-- Consentimientos: la fecha es la del servidor y el orden, el de inserción.
revoke insert on public.consentimientos from authenticated;
grant insert (usuario_id, tipo, version, aceptado) on public.consentimientos to authenticated;

create or replace function public.fijar_fecha_consentimiento()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.registrado_en := now();
  return new;
end;
$$;

create trigger consentimientos_fecha
  before insert on public.consentimientos
  for each row execute function public.fijar_fecha_consentimiento();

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
    order by c.id desc
    limit 1
  ), false);
$$;
revoke all on function public.tiene_consentimiento(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Descubrir: solo para quien participa, y sin viajes ya terminados.
-- (El nivel de detalle de edad y etapa se revisará en la fase 3.)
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
    -- Quien consulta tiene que tener perfil visible y términos aceptados:
    -- no se puede mirar sin dejarse ver.
    and exists (
      select 1 from public.perfiles yo
      where yo.id = (select auth.uid()) and yo.visible
    )
    and public.tiene_consentimiento((select auth.uid()), 'terminos')
    and p.visible
    and p.id <> (select auth.uid())
    and (p_ruta_id is null or p.ruta_id = p_ruta_id)
    and (p.fecha_inicio is null or p.fecha_inicio + p.dias >= current_date)
  order by p.actualizado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 100);
$$;

revoke all on function public.descubrir_perfiles(text, int) from public, anon;
grant execute on function public.descubrir_perfiles(text, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Higiene: las funciones de trigger no se pueden ejecutar desde la API.
-- ---------------------------------------------------------------------------
revoke execute on function public.tocar_actualizado() from public, anon, authenticated;
revoke execute on function public.exigir_consentimiento_sensible() from public, anon, authenticated;
revoke execute on function public.al_retirar_consentimiento() from public, anon, authenticated;
revoke execute on function public.fijar_fechas_alta() from public, anon, authenticated;
revoke execute on function public.fijar_fecha_consentimiento() from public, anon, authenticated;
