-- Arreglos de la auditoría de seguridad del 20-12-2026.
--
-- A1/M1. Las denuncias solo ocultan a alguien al momento si vienen de cuentas
--        «fiables»: con más de un día y con algún contacto previo con esa
--        persona. Si no, la denuncia queda igualmente para moderación.
-- A2.    Quien es suspendido no puede borrar la cuenta y volver con el mismo
--        email: se guarda la huella (SHA-256) del email, nunca el email.
--        Antes de borrar una cuenta con denuncias abiertas, sus mensajes a
--        quien la denunció se copian a la denuncia como prueba.
-- M2.    Máximo de ficheros por persona en el almacenamiento.

-- ---------------------------------------------------------------------------
-- A1/M1. Denuncias
-- ---------------------------------------------------------------------------

/** ¿Han coincidido? Decisión en Descubre, mensaje o grupo en común. */
create or replace function public.hubo_contacto(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from public.interacciones
      where (de_id = a and a_id = b) or (de_id = b and a_id = a)
    ) or exists (
      select 1 from public.mensajes
      where (de_id = a and a_id = b) or (de_id = b and a_id = a)
    ) or exists (
      select 1 from public.grupo_miembros x
      join public.grupo_miembros y on y.grupo_id = x.grupo_id
      where x.usuario_id = a and y.usuario_id = b
    );
$$;
revoke all on function public.hubo_contacto(uuid, uuid) from public, anon, authenticated;

/** Denunciante fiable: cuenta con más de un día y contacto previo. */
create or replace function public.denunciante_fiable(denunciante uuid, denunciado uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from auth.users u
      where u.id = denunciante and u.created_at < now() - interval '24 hours'
    ) and public.hubo_contacto(denunciante, denunciado);
$$;
revoke all on function public.denunciante_fiable(uuid, uuid) from public, anon, authenticated;

create or replace function public.al_denunciar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recientes int;
  menores int;
  distintos int;
  fiable boolean;
begin
  new.estado := 'pendiente';
  new.creado_en := now();

  -- Candado por persona: sin él, varias denuncias a la vez saltan los límites.
  perform pg_advisory_xact_lock(hashtext('denuncias:' || new.denunciante_id::text));

  select count(*), count(*) filter (where motivo = 'menor') into recientes, menores
  from public.denuncias
  where denunciante_id = new.denunciante_id and creado_en > now() - interval '24 hours';
  if recientes >= 10 then
    raise exception 'Has enviado muchas denuncias hoy. Si es urgente, llama al 112.'
      using errcode = 'P0001';
  end if;

  fiable := public.denunciante_fiable(new.denunciante_id, new.denunciado_id);

  -- Posible menor: se oculta al momento, pero solo con garantías.
  if new.motivo = 'menor' and fiable and menores < 2
     and public.puede_ver(new.denunciante_id, new.denunciado_id) then
    update public.perfiles set oculto_por_moderacion = true where id = new.denunciado_id;
  end if;

  -- Tres personas fiables distintas con denuncias abiertas: ocultación preventiva.
  select count(distinct d.denunciante_id) + (case when fiable then 1 else 0 end) into distintos
  from public.denuncias d
  where d.denunciado_id = new.denunciado_id and d.estado = 'pendiente'
    and d.denunciante_id <> new.denunciante_id
    and public.denunciante_fiable(d.denunciante_id, new.denunciado_id);
  if distintos >= 3 then
    update public.perfiles set oculto_por_moderacion = true where id = new.denunciado_id;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- A2. Cuentas vetadas
-- ---------------------------------------------------------------------------

create table if not exists public.cuentas_vetadas (
  huella    bytea primary key,
  creado_en timestamptz not null default now()
);
alter table public.cuentas_vetadas enable row level security;
revoke all on public.cuentas_vetadas from anon, authenticated;

/** Huella del email de una cuenta (minúsculas, sin espacios). */
create or replace function public.huella_email(u uuid)
returns bytea
language sql
stable
security definer
set search_path = ''
as $$
  select sha256(convert_to(lower(trim(email)), 'UTF8'))
  from auth.users where id = u and email is not null;
$$;
revoke all on function public.huella_email(uuid) from public, anon, authenticated;

create or replace function public.vetar_cuenta(u uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.cuentas_vetadas (huella)
  select h from (select public.huella_email(u) as h) x where h is not null
  on conflict do nothing;
$$;
revoke all on function public.vetar_cuenta(uuid) from public, anon, authenticated;

/** Un perfil nuevo de un email vetado nace oculto hasta que moderación lo mire. */
create or replace function public.perfil_vetado_al_alta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.cuentas_vetadas where huella = public.huella_email(new.id)) then
    new.oculto_por_moderacion := true;
  end if;
  return new;
end;
$$;
revoke all on function public.perfil_vetado_al_alta() from public, anon, authenticated;

drop trigger if exists perfiles_vetado_al_alta on public.perfiles;
create trigger perfiles_vetado_al_alta
  before insert on public.perfiles
  for each row execute function public.perfil_vetado_al_alta();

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
  if exists (select 1 from public.denuncias where id = p_id and denunciado_id = (select auth.uid())) then
    raise exception 'No puedes resolver una denuncia contra ti' using errcode = 'insufficient_privilege';
  end if;

  update public.denuncias set estado = p_estado, revisado_en = now()
  where id = p_id returning * into d;
  if d.id is null then
    raise exception 'No existe la denuncia' using errcode = 'no_data_found';
  end if;

  if p_estado = 'confirmada' and p_suspender then
    update public.perfiles set oculto_por_moderacion = true where id = d.denunciado_id;
    perform public.vetar_cuenta(d.denunciado_id);
  elsif p_estado = 'descartada' and not exists (
    select 1 from public.denuncias
    where denunciado_id = d.denunciado_id and estado in ('pendiente', 'confirmada')
  ) then
    update public.perfiles set oculto_por_moderacion = false where id = d.denunciado_id;
  end if;
end;
$$;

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

  -- Quien está suspendido no vuelve limpio con el mismo email.
  if exists (select 1 from public.perfiles where id = uid and oculto_por_moderacion) then
    perform public.vetar_cuenta(uid);
  end if;

  -- Las pruebas no desaparecen: los últimos mensajes a cada persona que le
  -- tiene una denuncia abierta se copian a esa denuncia.
  insert into public.denuncia_mensajes (denuncia_id, mensaje_id, texto)
  select d.id, m.id, m.texto
  from public.denuncias d
  cross join lateral (
    select id, texto from public.mensajes
    where de_id = uid and a_id = d.denunciante_id
    order by id desc limit 50
  ) m
  where d.denunciado_id = uid and d.estado = 'pendiente'
  on conflict do nothing;

  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

-- ---------------------------------------------------------------------------
-- M2. Máximo de ficheros por persona
-- ---------------------------------------------------------------------------

/** Ficheros de quien llama en un bucket (solo los propios: no sirve para mirar a otros). */
create or replace function public.mis_ficheros(p_bucket text)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from storage.objects
  where bucket_id = p_bucket and (storage.foldername(name))[1] = (select auth.uid())::text;
$$;
revoke all on function public.mis_ficheros(text) from public, anon;
grant execute on function public.mis_ficheros(text) to authenticated;

drop policy if exists "fotos: el dueño sube a su carpeta" on storage.objects;
create policy "fotos: el dueño sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.mis_ficheros('fotos') < 5
  );

drop policy if exists "verificaciones: el dueño sube a su carpeta" on storage.objects;
create policy "verificaciones: el dueño sube a su carpeta"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'verificaciones'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.mis_ficheros('verificaciones') < 5
  );
