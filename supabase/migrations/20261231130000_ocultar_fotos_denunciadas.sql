-- =============================================================================
-- Fotos sexuales o violentas: se ocultan con la primera denuncia
--   * Al denunciar un perfil (o la ficha de un grupo) por «contenido_sexual», sus
--     fotos dejan de verse hasta que moderación lo revise. También las que suba
--     mientras tanto: si no, bastaría con volver a subir la misma.
--   * Contra abusos: cuenta con más de un día, dos al día como mucho, y no vale
--     quien ya denunció así en falso a esa persona o a dos personas en 90 días.
--   * Al confirmar, las fotos se quitan. Al descartar, vuelven a verse.
-- =============================================================================

alter table public.denuncias
  add column retiene_perfil boolean not null default false,
  add column retiene_grupo  bigint references public.grupos (id) on delete set null;
create index denuncias_retiene_perfil on public.denuncias (denunciado_id) where retiene_perfil and estado = 'pendiente';
create index denuncias_retiene_grupo on public.denuncias (retiene_grupo) where retiene_grupo is not null;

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
    and (select count(*) from public.denuncias d
         where d.denunciante_id = denunciante and (d.retiene_perfil or d.retiene_grupo is not null)
           and d.creado_en > now() - interval '24 hours') < 2
    and not exists (
      select 1 from public.denuncias d
      where d.denunciante_id = denunciante and d.denunciado_id = denunciado
        and d.motivo = 'contenido_sexual' and d.estado = 'descartada')
    and (select count(*) from public.denuncias d
         where d.denunciante_id = denunciante and d.motivo = 'contenido_sexual'
           and d.estado = 'descartada' and d.revisado_en > now() - interval '90 days') < 2;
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
    select 1 from public.denuncias
    where denunciado_id = u and retiene_perfil and estado = 'pendiente');
$$;
revoke all on function public.fotos_retenidas(uuid) from public, anon, authenticated;

-- Igual que en 20261220210000, más la ocultación de fotos.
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

  -- Fotos sexuales o violentas: dejan de verse hasta que se revise. Si se denuncia
  -- un mensaje, las fotos no tienen nada que ver.
  new.retiene_perfil := false;
  new.retiene_grupo := null;
  if new.motivo = 'contenido_sexual' and new.mensaje_id is null
     and public.puede_retener_fotos(new.denunciante_id, new.denunciado_id) then
    if new.grupo_id is not null then
      new.retiene_grupo := new.grupo_id;
    elsif public.puede_ver(new.denunciante_id, new.denunciado_id)
      and (public.misma_ruta_vigente(new.denunciante_id, new.denunciado_id)
           or public.son_conexion(new.denunciante_id, new.denunciado_id)) then
      new.retiene_perfil := true;
    end if;
  end if;

  return new;
end;
$$;

-- Igual que en 20261230220000; si ya había una denuncia abierta, también oculta.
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
    -- Mismo candado que al denunciar: el límite diario se cuenta de una en una.
    perform pg_advisory_xact_lock(hashtext('denuncias:' || yo::text));
    update public.denuncias set grupo_id = g.id, foto_path = g.foto_path,
      retiene_grupo = case
        when p_motivo = 'contenido_sexual' and public.puede_retener_fotos(yo, g.creador_id) then g.id
        else retiene_grupo end
    where id = abierta;
    insert into public.denuncia_mensajes (denuncia_id, origen, mensaje_id, texto)
    values (abierta, 'ficha', g.id, v_texto)
    on conflict do nothing;
  end if;
end;
$$;

-- Igual que en 20261129120000, sin las fotos ocultas. De aquí salen también las
-- demás fotos (galerias_visibles). Moderación las sigue viendo por su vía.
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
         select 1 from public.denuncias r
         where r.retiene_grupo = g.id and r.denunciado_id = g.creador_id and r.estado = 'pendiente'))
       and public.puede_participar(g.creador_id)
       and not public.hay_bloqueo((select auth.uid()), g.creador_id))
      or (public.es_moderador((select auth.uid()))
          and exists (select 1 from public.denuncias d where d.grupo_id = g.id and d.estado = 'pendiente'
                        -- Solo la foto denunciada y de la persona denunciada, no la que haya después.
                        and d.denunciado_id = g.creador_id and d.foto_path = g.foto_path))
    );
$$;

-- Igual que en 20261220210000, más quitar las fotos al confirmar.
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

  -- Confirmada: las fotos que estaban ocultas se quitan (y con ellas la marca de
  -- verificado). Descartada: vuelven a verse solas, porque ya no está pendiente.
  if p_estado = 'confirmada' and d.retiene_perfil then
    update public.perfiles set foto_path = null where id = d.denunciado_id;
    delete from public.perfil_fotos where usuario_id = d.denunciado_id;
  end if;
  if p_estado = 'confirmada' and d.retiene_grupo is not null then
    update public.grupos set foto_path = null
    where id = d.retiene_grupo and creador_id = d.denunciado_id;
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

-- La cola dice si hay fotos ocultas esperando: van primero, tras «posible menor».
drop function public.denuncias_pendientes();
create function public.denuncias_pendientes()
returns table (id bigint, denunciado_id uuid, usuario text, motivo text, detalle text,
               texto_denunciado text, pruebas text[], creado_en timestamptz, total_abiertas bigint,
               grupo_id bigint, con_foto boolean, fotos_ocultas boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.denunciado_id, p.usuario, d.motivo, d.detalle, d.texto_denunciado,
         array(select dm.texto from public.denuncia_mensajes dm where dm.denuncia_id = d.id order by dm.creado_en),
         d.creado_en, count(*) over (partition by d.denunciado_id), d.grupo_id, d.foto_path is not null,
         d.retiene_perfil or d.retiene_grupo is not null
  from public.denuncias d
  left join public.perfiles p on p.id = d.denunciado_id
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
  order by (d.motivo = 'menor') desc, (d.retiene_perfil or d.retiene_grupo is not null) desc, d.creado_en;
$$;
revoke all on function public.denuncias_pendientes() from public, anon;
grant execute on function public.denuncias_pendientes() to authenticated;
