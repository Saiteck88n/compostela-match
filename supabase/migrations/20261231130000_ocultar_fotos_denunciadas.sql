-- =============================================================================
-- Fotos sexuales o violentas: se ocultan con la primera denuncia
--   * Al denunciar un perfil (o la ficha de un grupo) por «contenido_sexual» se
--     apunta qué fotos había. Si quien denuncia es fiable, dejan de verse hasta
--     que moderación lo revise, y también las que se suban mientras tanto.
--   * Fiable: cuenta con más de un día, dos ocultaciones al día y tres sin revisar
--     como mucho, y no vale quien ya denunció así en falso a esa persona o dos
--     veces en 90 días.
--   * Las fotos que moderación ya dio por buenas no se vuelven a ocultar.
--   * Al confirmar, las fotos denunciadas se quitan, no se pueden volver a poner y moderación
--     borra los ficheros. Al descartar, vuelven a verse.
-- =============================================================================

create table public.fotos_denunciadas (
  id             bigint generated always as identity primary key,
  denuncia_id    bigint not null references public.denuncias (id) on delete cascade,
  denunciante_id uuid references auth.users (id) on delete set null,
  denunciado_id  uuid not null references auth.users (id) on delete cascade,
  ambito         text not null check (ambito in ('perfil', 'grupo')),
  grupo_id       bigint references public.grupos (id) on delete set null,
  rutas          text[] not null,
  oculta         boolean not null,
  -- sin_prueba: descartada, pero la foto denunciada ya no estaba para mirarla.
  estado         text not null default 'pendiente'
                 check (estado in ('pendiente', 'confirmada', 'descartada', 'sin_prueba')),
  creado_en      timestamptz not null default now(),
  revisado_en    timestamptz
);
create index fotos_denunciadas_denuncia on public.fotos_denunciadas (denuncia_id);
create index fotos_denunciadas_denunciado on public.fotos_denunciadas (denunciado_id, estado);
create index fotos_denunciadas_denunciante on public.fotos_denunciadas (denunciante_id, creado_en);
create index fotos_denunciadas_grupo on public.fotos_denunciadas (grupo_id) where grupo_id is not null;
alter table public.fotos_denunciadas enable row level security;
revoke all on public.fotos_denunciadas from anon, authenticated;

/** ¿La denuncia de esta persona puede ocultar fotos por sí sola? */
create function public.puede_retener_fotos(denunciante uuid, denunciado uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
      select 1 from auth.users u
      where u.id = denunciante and u.created_at < now() - interval '24 hours'
    )
    and (select count(*) from public.fotos_denunciadas r
         where r.denunciante_id = denunciante and r.oculta
           and r.creado_en > now() - interval '24 hours') < 2
    -- Sin revisar a la vez: si moderación tarda, no puede ir ocultando a más gente.
    and (select count(*) from public.fotos_denunciadas r
         where r.denunciante_id = denunciante and r.oculta and r.estado = 'pendiente') < 3
    and not exists (
      select 1 from public.fotos_denunciadas r
      where r.denunciante_id = denunciante and r.denunciado_id = denunciado and r.estado = 'descartada')
    -- Si la foto había cambiado no se sabe si mintió: vale otra vez, no siempre.
    and (select count(*) from public.fotos_denunciadas r
         where r.denunciante_id = denunciante and r.denunciado_id = denunciado and r.estado = 'sin_prueba') < 2
    and (select count(*) from public.fotos_denunciadas r
         where r.denunciante_id = denunciante and r.estado = 'sin_prueba'
           and r.revisado_en > now() - interval '90 days') < 4
    and (select count(*) from public.fotos_denunciadas r
         where r.denunciante_id = denunciante and r.estado = 'descartada'
           and r.revisado_en > now() - interval '90 days') < 2;
$$;
revoke all on function public.puede_retener_fotos(uuid, uuid) from public, anon, authenticated;

/** ¿Sus fotos de perfil están ocultas a la espera de revisión? */
create function public.fotos_retenidas(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.fotos_denunciadas
    where denunciado_id = u and ambito = 'perfil' and oculta and estado = 'pendiente');
$$;
revoke all on function public.fotos_retenidas(uuid) from public, anon, authenticated;

/** ¿Es el mismo fichero que había entonces? Se puede borrar y subir otro con ese nombre. */
create function public.foto_sin_cambiar(ruta text, desde timestamptz)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from storage.objects o
    where o.bucket_id = 'fotos' and o.name = ruta and greatest(o.created_at, o.updated_at) <= desde);
$$;
revoke all on function public.foto_sin_cambiar(text, timestamptz) from public, anon, authenticated;

/** Apunta las fotos que hay al denunciar y, si procede, las oculta. */
create function public.anotar_fotos_denunciadas(p_denuncia bigint, denunciante uuid, denunciado uuid, p_grupo bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rutas text[];
  v_ambito text := case when p_grupo is null then 'perfil' else 'grupo' end;
begin
  -- Mismo candado que al denunciar: sin él, varias a la vez saltan el límite.
  perform pg_advisory_xact_lock(hashtext('denuncias:' || denunciante::text));
  if exists (select 1 from public.fotos_denunciadas r
             where r.denuncia_id = p_denuncia and r.ambito = v_ambito and r.grupo_id is not distinct from p_grupo) then
    return;
  end if;
  if p_grupo is null then
    select array_agg(f.ruta) into v_rutas from (
      select foto_path as ruta from public.perfiles where id = denunciado and foto_path is not null
      union select foto_path from public.perfil_fotos where usuario_id = denunciado
    ) f;
  else
    select array[g.foto_path] into v_rutas from public.grupos g where g.id = p_grupo and g.foto_path is not null;
  end if;
  if v_rutas is null then
    return;
  end if;
  insert into public.fotos_denunciadas (denuncia_id, denunciante_id, denunciado_id, ambito, grupo_id, rutas, oculta)
  values (p_denuncia, denunciante, denunciado, v_ambito, p_grupo, v_rutas,
    public.puede_retener_fotos(denunciante, denunciado)
    -- Si todas se revisaron ya y estaban bien, solo va a la cola.
    and exists (
      select 1 from unnest(v_rutas) u(ruta)
      where not exists (
        select 1 from public.fotos_denunciadas r
        where r.denunciado_id = denunciado and r.estado = 'descartada' and u.ruta = any (r.rutas)
          and public.foto_sin_cambiar(u.ruta, r.creado_en)))
    -- Solo oculta quien podía verlas. (En un grupo ya se ha comprobado antes.)
    and (p_grupo is not null
      or (public.puede_ver(denunciante, denunciado)
          and (public.misma_ruta_vigente(denunciante, denunciado) or public.son_conexion(denunciante, denunciado)))));
end;
$$;
revoke all on function public.anotar_fotos_denunciadas(bigint, uuid, uuid, bigint) from public, anon, authenticated;

create function public.al_denunciar_fotos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.anotar_fotos_denunciadas(new.id, new.denunciante_id, new.denunciado_id, new.grupo_id);
  return null;
end;
$$;
revoke all on function public.al_denunciar_fotos() from public, anon, authenticated;
-- Si se denuncia un mensaje, las fotos no tienen nada que ver.
create trigger denuncias_fotos
  after insert on public.denuncias
  for each row when (new.motivo = 'contenido_sexual' and new.mensaje_id is null)
  execute function public.al_denunciar_fotos();

-- Denunciar un perfil. Si ya había una denuncia abierta por otra cosa, añade las fotos.
create function public.denunciar_perfil(p_usuario uuid, p_motivo text, p_detalle text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  abierta bigint;
begin
  if yo is null or p_usuario is null or p_usuario = yo then
    raise exception 'No puedes denunciar ese perfil' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtext('denuncias:' || yo::text));
  select d.id into abierta from public.denuncias d
  where d.denunciante_id = yo and d.denunciado_id = p_usuario and d.estado = 'pendiente';
  if abierta is null then
    insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle)
    values (yo, p_usuario, p_motivo, left(coalesce(p_detalle, ''), 500));
  elsif p_motivo is distinct from 'contenido_sexual'
     or exists (select 1 from public.fotos_denunciadas r where r.denuncia_id = abierta and r.ambito = 'perfil') then
    raise exception 'Ya has denunciado a esta persona' using errcode = 'unique_violation';
  else
    update public.denuncias
    set detalle = left(concat_ws(' · ', nullif(detalle, ''), nullif(p_detalle, '')), 500)
    where id = abierta;
    perform public.anotar_fotos_denunciadas(abierta, yo, p_usuario, null);
  end if;
end;
$$;
revoke all on function public.denunciar_perfil(uuid, text, text) from public, anon;
grant execute on function public.denunciar_perfil(uuid, text, text) to authenticated;

-- Si quien denunció borra su cuenta, la denuncia se va con ella, salvo que haya
-- fotos por revisar: entonces queda sin su nombre ni lo que escribió.
alter table public.denuncias alter column denunciante_id drop not null;
alter table public.denuncias drop constraint denuncias_denunciante_id_fkey;
alter table public.denuncias add constraint denuncias_denunciante_id_fkey
  foreign key (denunciante_id) references auth.users (id) on delete set null;
create function public.denuncia_sin_denunciante()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.fotos_denunciadas r where r.denuncia_id = new.id and r.estado = 'pendiente') then
    update public.denuncias set detalle = '' where id = new.id;
  else
    delete from public.denuncias where id = new.id;
  end if;
  return null;
end;
$$;
revoke all on function public.denuncia_sin_denunciante() from public, anon, authenticated;
create trigger denuncias_sin_denunciante
  after update of denunciante_id on public.denuncias
  for each row when (old.denunciante_id is not null and new.denunciante_id is null)
  execute function public.denuncia_sin_denunciante();

/** Cierra las fotos de una denuncia: las quita o las vuelve a enseñar. */
create function public.resolver_fotos_denunciadas(p_denuncia bigint, p_estado text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.fotos_denunciadas;
begin
  for r in select * from public.fotos_denunciadas
           where denuncia_id = p_denuncia and estado = 'pendiente' for update loop
    if p_estado = 'descartada' then
      -- Si la foto ya no estaba o es otra, no se puede decir que la denuncia fuera falsa.
      update public.fotos_denunciadas set revisado_en = now(), estado = case
        when exists (select 1 from unnest(r.rutas) u(ruta)
                     where not public.foto_sin_cambiar(u.ruta, r.creado_en))
        then 'sin_prueba' else 'descartada' end
      where id = r.id;
      continue;
    end if;

    -- Solo las denunciadas, que son las que se han mirado. Se quitan de todos los
    -- sitios donde las tenga puestas; las que haya subido después no se tocan.
    update public.fotos_denunciadas set estado = 'confirmada', revisado_en = now() where id = r.id;
    update public.perfiles set foto_path = null where id = r.denunciado_id and foto_path = any (r.rutas);
    delete from public.perfil_fotos where usuario_id = r.denunciado_id and foto_path = any (r.rutas);
    update public.grupos set foto_path = null where creador_id = r.denunciado_id and foto_path = any (r.rutas);
    -- Otras denuncias de esas mismas fotos: ya están quitadas.
    update public.fotos_denunciadas o set estado = 'confirmada', revisado_en = now()
    where o.denunciado_id = r.denunciado_id and o.estado = 'pendiente' and o.rutas <@ r.rutas;
  end loop;
end;
$$;
revoke all on function public.resolver_fotos_denunciadas(bigint, text) from public, anon, authenticated;

-- Una foto retirada no se puede volver a poner, aunque el fichero siga ahí.
create function public.sin_fotos_retiradas()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.foto_path is not null and exists (
    select 1 from public.fotos_denunciadas r
    where r.denunciado_id = split_part(new.foto_path, '/', 1)::uuid
      and r.estado = 'confirmada' and new.foto_path = any (r.rutas)
  ) then
    raise exception 'Esa foto se retiró por incumplir las normas' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
revoke all on function public.sin_fotos_retiradas() from public, anon, authenticated;
create trigger perfiles_sin_fotos_retiradas before insert or update of foto_path on public.perfiles
  for each row execute function public.sin_fotos_retiradas();
create trigger perfil_fotos_sin_fotos_retiradas before insert or update of foto_path on public.perfil_fotos
  for each row execute function public.sin_fotos_retiradas();
create trigger grupos_sin_fotos_retiradas before insert or update of foto_path on public.grupos
  for each row execute function public.sin_fotos_retiradas();

-- Moderación borra los ficheros retirados (y solo esos) por la API de Storage.
create function public.foto_retirada(p_nombre text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.soy_moderador() and exists (
    select 1 from public.fotos_denunciadas r where r.estado = 'confirmada' and p_nombre = any (r.rutas));
$$;
revoke all on function public.foto_retirada(text) from public, anon;
grant execute on function public.foto_retirada(text) to authenticated;
create policy "fotos: moderación encuentra las retiradas" on storage.objects
  for select to authenticated using (bucket_id = 'fotos' and public.foto_retirada(name));
create policy "fotos: moderación borra las retiradas" on storage.objects
  for delete to authenticated using (bucket_id = 'fotos' and public.foto_retirada(name));

create function public.fotos_por_borrar()
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select distinct o.name
  from public.fotos_denunciadas r
  cross join lateral unnest(r.rutas) u(ruta)
  join storage.objects o on o.bucket_id = 'fotos' and o.name = u.ruta
  where r.estado = 'confirmada' and public.soy_moderador()
  limit 100;
$$;
revoke all on function public.fotos_por_borrar() from public, anon;
grant execute on function public.fotos_por_borrar() to authenticated;

-- Igual que en 20261230220000; si ya había una denuncia abierta, apunta también la foto.
create or replace function public.denunciar_grupo(p_grupo bigint, p_motivo text, p_detalle text default '')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
  v_texto text;
  abierta bigint;
begin
  select * into g from public.grupos where id = p_grupo;
  if yo is null or g.id is null or g.creador_id = yo or not public.puede_leer_grupo(p_grupo, yo) then
    raise exception 'No puedes denunciar ese grupo' using errcode = 'insufficient_privilege';
  end if;
  v_texto := g.nombre || case when g.descripcion <> '' then ': ' || g.descripcion else '' end;

  select d.id into abierta from public.denuncias d
  where d.denunciante_id = yo and d.denunciado_id = g.creador_id and d.estado = 'pendiente';
  if abierta is null then
    insert into public.denuncias (denunciante_id, denunciado_id, motivo, detalle, texto_denunciado, grupo_id, foto_path)
    values (yo, g.creador_id, p_motivo, left(coalesce(p_detalle, ''), 500), v_texto, g.id, g.foto_path);
  else
    if (select count(*) from public.denuncia_mensajes where denuncia_id = abierta) >= 20 then
      raise exception 'Ya has aportado muchas pruebas a esta denuncia.' using errcode = 'P0001';
    end if;
    update public.denuncias set grupo_id = g.id, foto_path = g.foto_path where id = abierta;
    insert into public.denuncia_mensajes (denuncia_id, origen, mensaje_id, texto)
    values (abierta, 'ficha', g.id, v_texto)
    on conflict do nothing;
    if p_motivo = 'contenido_sexual' then
      perform public.anotar_fotos_denunciadas(abierta, yo, g.creador_id, g.id);
    end if;
  end if;
end;
$$;

-- Igual que en 20261129120000, sin las fotos ocultas.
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
    and not public.fotos_retenidas(p.id)
    and public.puede_ver((select auth.uid()), p.id)
    and (public.misma_ruta_vigente((select auth.uid()), p.id)
         or public.son_conexion((select auth.uid()), p.id));
$$;

-- Igual que en 20261230210000, más las denunciadas para moderación.
create or replace function public.galerias_visibles(p_ids uuid[])
returns table (id uuid, orden int, foto_path text)
language sql
stable
security definer
set search_path = ''
as $$
  with permitidas as (
    select v.id from public.fotos_visibles(p_ids) v
    union
    select d.denunciado_id from public.denuncias d
    where d.denunciado_id = any (p_ids[1:50]) and d.estado = 'pendiente' and public.soy_moderador()
  )
  select p.id, 0, p.foto_path from public.perfiles p join permitidas x on x.id = p.id where p.foto_path is not null
  union all
  select f.usuario_id, f.orden::int, f.foto_path from public.perfil_fotos f join permitidas x on x.id = f.usuario_id
  union all
  -- Moderación ve además las que había al denunciar, aunque ya no estén puestas.
  select x.id, 9 + row_number() over (partition by x.id order by x.ruta)::int, x.ruta
  from (
    select distinct r.denunciado_id as id, u.ruta
    from public.fotos_denunciadas r cross join lateral unnest(r.rutas) as u(ruta)
    where r.denunciado_id = any (p_ids[1:50]) and r.estado = 'pendiente' and public.soy_moderador()
      and not exists (select 1 from public.perfiles p where p.id = r.denunciado_id and p.foto_path = u.ruta)
      and not exists (select 1 from public.perfil_fotos f where f.foto_path = u.ruta)
  ) x
  order by 1, 2;
$$;

-- Igual que en 20261230220000, sin la foto oculta (quien organiza ve la suya).
create or replace function public.fotos_grupos_visibles(p_ids bigint[])
returns table (id bigint, foto_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select g.id, g.foto_path
  from public.grupos g
  where g.id = any (p_ids[1:50])
    and g.foto_path is not null
    and (
      (public.puede_leer_grupo(g.id, (select auth.uid()))
       and (g.creador_id = (select auth.uid()) or not exists (
         select 1 from public.fotos_denunciadas r
         where r.grupo_id = g.id and r.denunciado_id = g.creador_id and r.oculta and r.estado = 'pendiente'))
       and public.puede_participar(g.creador_id)
       and not public.hay_bloqueo((select auth.uid()), g.creador_id))
      or (public.es_moderador((select auth.uid()))
          and exists (select 1 from public.denuncias d where d.grupo_id = g.id and d.estado = 'pendiente'
                        -- Solo la foto denunciada y de la persona denunciada, no la que haya después.
                        and d.denunciado_id = g.creador_id and d.foto_path = g.foto_path))
    );
$$;

-- Igual que en 20261220210000, más las fotos. Una denuncia resuelta no se resuelve otra vez.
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
  where id = p_id and estado = 'pendiente' returning * into d;
  if d.id is null then
    raise exception 'La denuncia no existe o ya está resuelta' using errcode = 'no_data_found';
  end if;

  perform public.resolver_fotos_denunciadas(d.id, p_estado);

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

-- La cola dice si hay fotos denunciadas, si están ocultas y cuántas ya no están.
drop function public.denuncias_pendientes();
create or replace function public.denuncias_pendientes()
returns table (id bigint, denunciado_id uuid, usuario text, motivo text, detalle text,
               texto_denunciado text, pruebas text[], creado_en timestamptz, total_abiertas bigint,
               grupo_id bigint, con_foto boolean,
               fotos_denunciadas boolean, fotos_ocultas boolean, fotos_faltan int)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.denunciado_id, p.usuario, d.motivo, d.detalle, d.texto_denunciado,
         array(select dm.texto from public.denuncia_mensajes dm where dm.denuncia_id = d.id order by dm.creado_en),
         d.creado_en, count(*) over (partition by d.denunciado_id), d.grupo_id, d.foto_path is not null,
         f.hay, f.ocultas, f.faltan
  from public.denuncias d
  left join public.perfiles p on p.id = d.denunciado_id
  cross join lateral (
    select count(*) > 0 as hay, coalesce(bool_or(r.oculta), false) as ocultas,
           coalesce(sum((select count(*) from unnest(r.rutas) u(ruta)
                         where not public.foto_sin_cambiar(u.ruta, r.creado_en))), 0)::int as faltan
    from public.fotos_denunciadas r where r.denuncia_id = d.id and r.estado = 'pendiente'
  ) f
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
  order by (d.motivo = 'menor') desc, f.ocultas desc, d.creado_en;
$$;
revoke all on function public.denuncias_pendientes() from public, anon;
grant execute on function public.denuncias_pendientes() to authenticated;

-- La limpieza diaria, con las fotos denunciadas.
create or replace function public.purgar_mensajes_antiguos()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  -- Conexiones que ya no están vigentes: 30 días. Cualquier mensaje: 180.
  delete from public.mensajes m
  where (m.creado_en < now() - interval '30 days' and not public.son_conexion(m.de_id, m.a_id))
     or m.creado_en < now() - interval '180 days';
  get diagnostics n = row_count;
  -- Copias de texto en denuncias ya resueltas: un año tras la revisión.
  update public.denuncias set texto_denunciado = null
  where texto_denunciado is not null and estado <> 'pendiente' and revisado_en < now() - interval '365 days';
  delete from public.denuncia_mensajes dm
  using public.denuncias d
  where d.id = dm.denuncia_id and d.estado <> 'pendiente' and d.revisado_en < now() - interval '365 days';
  -- Fotos denunciadas que no se retiraron: lo mismo.
  delete from public.fotos_denunciadas
  where estado in ('descartada', 'sin_prueba') and revisado_en < now() - interval '365 days';
  return n;
end;
$$;
