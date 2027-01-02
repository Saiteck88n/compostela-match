-- =============================================================================
-- Avisar a quien modera cuando entra una denuncia
--   * La app llama a la función «avisar» tras denunciar; esta pide aquí a quién
--     avisar, por notificación y por correo. Nunca sale de la base de datos
--     quién denuncia, a quién ni qué dice.
--   * La misma persona no provoca más de un aviso por hora mientras lo suyo siga
--     sin revisar. Nunca silencia las denuncias de otras.
--   * 20 correos al día (40 si es un posible menor o un peligro): comparten cupo
--     con los códigos de acceso. La notificación al móvil no tiene ese tope.
--   * Cada moderador puede apagar sus correos desde Moderación.
-- =============================================================================

alter table public.moderadores add column aviso_correo boolean not null default true;

-- Denuncias ya avisadas. Aparte de «denuncias», que quien denuncia sí puede leer.
create table public.denuncias_avisadas (
  denuncia_id bigint primary key references public.denuncias (id) on delete cascade,
  creado_en   timestamptz not null default now()
);
create index denuncias_avisadas_antiguedad on public.denuncias_avisadas (creado_en);
alter table public.denuncias_avisadas enable row level security;
revoke all on public.denuncias_avisadas from public, anon, authenticated;
-- Lo que ya estaba antes de este cambio no genera avisos.
insert into public.denuncias_avisadas (denuncia_id, creado_en)
select id, creado_en from public.denuncias;

-- Cuántos correos se han mandado, sin más datos: así borrar la cuenta que
-- denunció no reinicia la cuenta.
create table public.correos_moderacion (
  id        bigint generated always as identity primary key,
  cuantos   int not null,
  tipo      text not null default 'denuncia' check (tipo in ('denuncia', 'reclamacion')),
  creado_en timestamptz not null default now()
);
alter table public.correos_moderacion enable row level security;
revoke all on public.correos_moderacion from public, anon, authenticated;

-- Solo para la función «avisar». p_de sale de la sesión de quien ha denunciado.
-- Nulo si no toca avisar. Quien modera no recibe aviso de una denuncia contra sí.
create function public.preparar_aviso_denuncia(p_de uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  nuevas bigint[];
  quienes uuid[];
  v_correos jsonb := '[]'::jsonb;
  tope int;
begin
  -- De una en una: dos denuncias a la vez no avisan dos veces.
  perform pg_advisory_xact_lock(hashtext('avisos-denuncias'));
  if p_de is null or not exists (
    select 1 from public.denuncias d
    where d.denunciante_id = p_de and d.estado = 'pendiente' and d.creado_en > now() - interval '10 minutes'
      and not exists (select 1 from public.denuncias_avisadas a where a.denuncia_id = d.id)
  ) then
    return null;
  end if;
  -- Ya se avisó por esta persona hace menos de una hora y sigue sin revisar.
  if exists (
    select 1 from public.denuncias_avisadas a join public.denuncias d on d.id = a.denuncia_id
    where a.creado_en > now() - interval '1 hour' and d.estado = 'pendiente' and d.denunciante_id = p_de
  ) and not exists (
    select 1 from public.denuncias d
    where d.denunciante_id = p_de and d.estado = 'pendiente' and d.motivo in ('menor', 'peligro')
      and not exists (select 1 from public.denuncias_avisadas a where a.denuncia_id = d.id)
  ) then
    return null;
  end if;

  -- Todas las que falten por avisar, no solo la de quien llama.
  select array_agg(d.id) into nuevas from public.denuncias d
  where d.estado = 'pendiente'
    and not exists (select 1 from public.denuncias_avisadas a where a.denuncia_id = d.id);
  select array_agg(m.usuario_id) into quienes from public.moderadores m
  where exists (select 1 from public.denuncias d
                where d.id = any (nuevas) and d.denunciado_id is distinct from m.usuario_id);
  if quienes is null then
    return null;
  end if;

  delete from public.correos_moderacion where creado_en < now() - interval '1 day';
  select case when exists (select 1 from public.denuncias d where d.id = any (nuevas) and d.motivo in ('menor', 'peligro'))
              then 40 else 20 end into tope;
  if (select coalesce(sum(c.cuantos), 0) from public.correos_moderacion c where c.tipo = 'denuncia') < tope then
    select coalesce(jsonb_agg(u.email), '[]'::jsonb) into v_correos
    from auth.users u join public.moderadores m on m.usuario_id = u.id
    where m.aviso_correo and u.id = any (quienes) and u.email is not null;
    insert into public.correos_moderacion (cuantos) values (jsonb_array_length(v_correos));
  end if;
  insert into public.denuncias_avisadas (denuncia_id) select unnest(nuevas);

  return jsonb_build_object(
    'denuncias', to_jsonb(nuevas),
    'correos', v_correos,
    'dispositivos', coalesce((
      select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
      from public.suscripciones_push s where s.usuario_id = any (quienes)
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.preparar_aviso_denuncia(uuid) from public, anon, authenticated;
grant execute on function public.preparar_aviso_denuncia(uuid) to service_role;

-- Si no ha salido ningún aviso, la siguiente denuncia lo vuelve a intentar.
create function public.deshacer_aviso_denuncia(p_denuncias bigint[])
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.denuncias_avisadas where denuncia_id = any (p_denuncias);
$$;
revoke all on function public.deshacer_aviso_denuncia(bigint[]) from public, anon, authenticated;
grant execute on function public.deshacer_aviso_denuncia(bigint[]) to service_role;

-- Cuántas puede revisar quien pregunta (0 si no modera). Las que van contra uno
-- mismo no cuentan: no las puede resolver.
create function public.denuncias_por_revisar()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.denuncias d
  where d.estado = 'pendiente' and public.es_moderador((select auth.uid()))
    and d.denunciado_id is distinct from (select auth.uid());
$$;
revoke all on function public.denuncias_por_revisar() from public, anon;
grant execute on function public.denuncias_por_revisar() to authenticated;

-- La cola ya no enseña a quien modera las denuncias contra sí: no las puede
-- resolver y podría adivinar quién las puso.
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
    and d.denunciado_id is distinct from (select auth.uid())
  order by (d.motivo = 'menor') desc, f.ocultas desc, d.creado_en;
$$;

-- Correos de denuncias: ver y cambiar lo de uno mismo (nulo si no modera).
create function public.mi_aviso_correo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select m.aviso_correo from public.moderadores m where m.usuario_id = (select auth.uid());
$$;
revoke all on function public.mi_aviso_correo() from public, anon;
grant execute on function public.mi_aviso_correo() to authenticated;

create function public.cambiar_aviso_correo(p_activo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.moderadores set aviso_correo = p_activo where usuario_id = (select auth.uid());
  if not found then
    raise exception 'Solo para moderadores' using errcode = 'insufficient_privilege';
  end if;
end;
$$;
revoke all on function public.cambiar_aviso_correo(boolean) from public, anon;
grant execute on function public.cambiar_aviso_correo(boolean) to authenticated;
