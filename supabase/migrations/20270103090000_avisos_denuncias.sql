-- =============================================================================
-- Avisar a quien modera cuando entra una denuncia
--   * La app llama a la función «avisar» tras denunciar; esta pide aquí a quién
--     avisar, por notificación y por correo. Nunca sale de la base de datos
--     quién denuncia, a quién ni qué dice: solo cuántas quedan por revisar.
--   * Como mucho un aviso por hora mientras siga sin revisarse lo ya avisado, y
--     20 tandas de correos al día: comparten cupo con los códigos de acceso.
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
  con_correo boolean;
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
  -- Ya se avisó hace menos de una hora y eso sigue sin revisar.
  if exists (
    select 1 from public.denuncias_avisadas a join public.denuncias d on d.id = a.denuncia_id
    where a.creado_en > now() - interval '1 hour' and d.estado = 'pendiente'
      and not exists (select 1 from public.moderadores m where m.usuario_id = d.denunciado_id)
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

  select count(distinct a.creado_en) < 20 into con_correo
  from public.denuncias_avisadas a where a.creado_en > now() - interval '1 day';
  insert into public.denuncias_avisadas (denuncia_id) select unnest(nuevas);

  return jsonb_build_object(
    'denuncias', to_jsonb(nuevas),
    'pendientes', (select count(*) from public.denuncias d where d.estado = 'pendiente'),
    'correos', coalesce((
      select jsonb_agg(u.email) from auth.users u join public.moderadores m on m.usuario_id = u.id
      where con_correo and m.aviso_correo and u.id = any (quienes) and u.email is not null
    ), '[]'::jsonb),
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
