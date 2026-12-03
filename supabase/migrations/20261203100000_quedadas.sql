-- =============================================================================
-- Proponer quedada (en un chat 1 a 1 o en un grupo)
--   * Sitio, día y hora (y una nota opcional). Las demás personas responden
--     «Voy» o «No puedo».
--   * Solo la ven quienes pueden hablar en ese chat o grupo (pueden_hablar /
--     puede_chatear_grupo), y nunca quien tiene un bloqueo con quien la propone.
--   * Retención: se borran 7 días después de la fecha de la quedada.
-- =============================================================================

create table public.quedadas (
  id         bigint generated always as identity primary key,
  creador_id uuid not null references auth.users (id) on delete cascade,
  con_id     uuid references auth.users (id) on delete cascade,
  grupo_id   bigint references public.grupos (id) on delete cascade,
  lugar      text not null check (char_length(lugar) between 1 and 80),
  cuando     timestamptz not null,
  nota       text not null default '' check (char_length(nota) <= 140),
  creado_en  timestamptz not null default now(),
  -- Cancelada: deja de verse, pero cuenta para el límite diario hasta la purga.
  cancelada_en timestamptz,
  check ((con_id is null) <> (grupo_id is null)),
  check (con_id is null or con_id <> creador_id)
);
create index quedadas_con on public.quedadas (creador_id, con_id);
create index quedadas_con_inversa on public.quedadas (con_id, creador_id);
create index quedadas_grupo on public.quedadas (grupo_id, cuando);
create index quedadas_cuando on public.quedadas (cuando);
alter table public.quedadas enable row level security;
revoke all on public.quedadas from anon, authenticated;

create table public.quedada_respuestas (
  quedada_id bigint not null references public.quedadas (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  voy        boolean not null,
  creado_en  timestamptz not null default now(),
  primary key (quedada_id, usuario_id)
);
create index quedada_respuestas_usuario on public.quedada_respuestas (usuario_id);
alter table public.quedada_respuestas enable row level security;
revoke all on public.quedada_respuestas from anon, authenticated;

-- ¿Puede `u` ver (y responder) esta quedada?
create or replace function public.puede_ver_quedada(q public.quedadas, u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select q.cancelada_en is null and case
    when q.con_id is not null then
      u in (q.creador_id, q.con_id) and public.pueden_hablar(q.creador_id, q.con_id)
    else
      public.puede_chatear_grupo(q.grupo_id, u)
      and public.puede_chatear_grupo(q.grupo_id, q.creador_id)
      and (u = q.creador_id or not public.hay_bloqueo(u, q.creador_id))
  end;
$$;
revoke all on function public.puede_ver_quedada(public.quedadas, uuid) from public, anon, authenticated;

create or replace function public.purgar_quedadas_antiguas()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.quedadas where cuando < now() - interval '7 days';
$$;
revoke all on function public.purgar_quedadas_antiguas() from public, anon, authenticated;

create or replace function public.proponer_quedada(
  p_con uuid, p_grupo bigint, p_lugar text, p_cuando timestamptz, p_nota text default ''
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  v_lugar text := btrim(coalesce(p_lugar, ''));
  v_nota text := btrim(coalesce(p_nota, ''));
  nueva bigint;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if (p_con is null) = (p_grupo is null) then
    raise exception 'Quedada no válida' using errcode = 'check_violation';
  end if;
  if p_con is not null and not public.pueden_hablar(yo, p_con) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;
  if p_grupo is not null and not public.puede_chatear_grupo(p_grupo, yo) then
    raise exception 'Ya no estás en este grupo' using errcode = 'insufficient_privilege';
  end if;
  if char_length(v_lugar) not between 1 and 80 or char_length(v_nota) > 140 then
    raise exception 'Pon un sitio (hasta 80 caracteres) y una nota corta.' using errcode = 'P0001';
  end if;
  if p_cuando is null or p_cuando < now() - interval '1 hour' or p_cuando > now() + interval '60 days' then
    raise exception 'Elige una fecha entre hoy y los próximos 60 días.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('quedadas:' || yo::text));
  if (select count(*) from public.quedadas where creador_id = yo and creado_en > now() - interval '24 hours') >= 10 then
    raise exception 'Has propuesto muchas quedadas hoy. Vuelve a intentarlo mañana.' using errcode = 'P0001';
  end if;
  perform public.purgar_quedadas_antiguas();
  insert into public.quedadas (creador_id, con_id, grupo_id, lugar, cuando, nota)
  values (yo, p_con, p_grupo, v_lugar, p_cuando, v_nota)
  returning id into nueva;
  -- Quien propone, va.
  insert into public.quedada_respuestas (quedada_id, usuario_id, voy) values (nueva, yo, true);
  return nueva;
end;
$$;
revoke all on function public.proponer_quedada(uuid, bigint, text, timestamptz, text) from public, anon;
grant execute on function public.proponer_quedada(uuid, bigint, text, timestamptz, text) to authenticated;

-- Quedadas de un chat o de un grupo (desde 6 horas antes de ahora en adelante).
create or replace function public.quedadas_de(p_con uuid, p_grupo bigint)
returns table (id bigint, mia boolean, creador text, lugar text, cuando timestamptz, nota text,
               mi_respuesta boolean, van text[], no_pueden int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null or (p_con is null) = (p_grupo is null) then
    return;
  end if;
  return query
    select q.id, q.creador_id = yo,
           (select p.usuario from public.perfiles p where p.id = q.creador_id),
           q.lugar, q.cuando, q.nota,
           (select r.voy from public.quedada_respuestas r where r.quedada_id = q.id and r.usuario_id = yo),
           coalesce((select array_agg(p.usuario order by r.creado_en)
                     from public.quedada_respuestas r join public.perfiles p on p.id = r.usuario_id
                     where r.quedada_id = q.id and r.voy
                       and (q.grupo_id is null or public.puede_chatear_grupo(q.grupo_id, r.usuario_id))
                       and (r.usuario_id = yo or not public.hay_bloqueo(yo, r.usuario_id))), '{}'::text[]),
           (select count(*)::int from public.quedada_respuestas r
             where r.quedada_id = q.id and not r.voy
               and (q.grupo_id is null or public.puede_chatear_grupo(q.grupo_id, r.usuario_id))
               and (r.usuario_id = yo or not public.hay_bloqueo(yo, r.usuario_id)))
    from public.quedadas q
    where q.cuando > now() - interval '6 hours'
      and ((p_con is not null and ((q.creador_id = yo and q.con_id = p_con) or (q.creador_id = p_con and q.con_id = yo)))
        or (p_grupo is not null and q.grupo_id = p_grupo))
      and public.puede_ver_quedada(q, yo)
    order by q.cuando
    limit 20;
end;
$$;
revoke all on function public.quedadas_de(uuid, bigint) from public, anon;
grant execute on function public.quedadas_de(uuid, bigint) to authenticated;

create or replace function public.responder_quedada(p_id bigint, p_voy boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  q public.quedadas;
begin
  select * into q from public.quedadas where public.quedadas.id = p_id;
  if yo is null or q.id is null or not public.puede_ver_quedada(q, yo)
     or q.cuando < now() - interval '6 hours' then
    raise exception 'Esa quedada ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  insert into public.quedada_respuestas (quedada_id, usuario_id, voy) values (p_id, yo, coalesce(p_voy, false))
  on conflict (quedada_id, usuario_id) do update set voy = excluded.voy, creado_en = now();
end;
$$;
revoke all on function public.responder_quedada(bigint, boolean) from public, anon;
grant execute on function public.responder_quedada(bigint, boolean) to authenticated;

create or replace function public.cancelar_quedada(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.quedadas set cancelada_en = now()
  where id = p_id and creador_id = (select auth.uid()) and cancelada_en is null;
$$;
revoke all on function public.cancelar_quedada(bigint) from public, anon;
grant execute on function public.cancelar_quedada(bigint) to authenticated;

-- Para Hoy: mis próximas quedadas (a las que voy), de hace 3 horas a 7 días.
create or replace function public.mis_quedadas()
returns table (id bigint, lugar text, cuando timestamptz, con_id uuid, con text, grupo_id bigint, grupo text)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.lugar, q.cuando,
         case when q.con_id is null then null
              when q.creador_id = (select auth.uid()) then q.con_id else q.creador_id end,
         (select p.usuario from public.perfiles p
          where q.con_id is not null
            and p.id = case when q.creador_id = (select auth.uid()) then q.con_id else q.creador_id end),
         q.grupo_id,
         (select g.nombre from public.grupos g where g.id = q.grupo_id)
  from public.quedadas q
  join public.quedada_respuestas r on r.quedada_id = q.id and r.usuario_id = (select auth.uid()) and r.voy
  where q.cuando between now() - interval '3 hours' and now() + interval '7 days'
    and public.puede_ver_quedada(q, (select auth.uid()))
  order by q.cuando
  limit 10;
$$;
revoke all on function public.mis_quedadas() from public, anon;
grant execute on function public.mis_quedadas() to authenticated;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('purgar-quedadas', '47 3 * * *', 'select public.purgar_quedadas_antiguas()');
  end if;
exception when others then
  raise notice 'pg_cron no disponible: las quedadas se purgan al proponer otras (%).', sqlerrm;
end
$$;

-- Descargar mis datos: añade quedadas propuestas y respuestas.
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
      select jsonb_agg(jsonb_build_object('motivo', d.motivo, 'detalle', d.detalle, 'estado', d.estado,
                                          'texto_denunciado', d.texto_denunciado, 'creado_en', d.creado_en))
      from public.denuncias d where d.denunciante_id = (select auth.uid())
    ), '[]'::jsonb),
    'decisiones', coalesce((
      select jsonb_agg(jsonb_build_object('sobre', i.a_id, 'tipo', i.tipo, 'creado_en', i.creado_en))
      from public.interacciones i where i.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('a', m.a_id, 'texto', m.texto, 'creado_en', m.creado_en, 'leido_en', m.leido_en) order by m.id)
      from public.mensajes m where m.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_recibidos', coalesce((
      select jsonb_agg(jsonb_build_object('de', m.de_id, 'texto', m.texto, 'creado_en', m.creado_en) order by m.id)
      from public.mensajes m where m.a_id = (select auth.uid())
    ), '[]'::jsonb),
    'grupos', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'estado', m.estado,
                                          'organizo', g.creador_id = m.usuario_id, 'desde', m.creado_en,
                                          'presentacion', nullif(m.presentacion, '')))
      from public.grupo_miembros m join public.grupos g on g.id = m.grupo_id
      where m.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'mensajes_grupo_enviados', coalesce((
      select jsonb_agg(jsonb_build_object('grupo', g.nombre, 'texto', x.texto, 'creado_en', x.creado_en) order by x.id)
      from public.grupo_mensajes x join public.grupos g on g.id = x.grupo_id
      where x.de_id = (select auth.uid())
    ), '[]'::jsonb),
    'sellos', coalesce((
      select jsonb_agg(jsonb_build_object('ruta', s.ruta_id, 'etapa', s.etapa, 'dia', s.dia) order by s.dia, s.etapa)
      from public.sellos s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'quedadas_propuestas', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', q.lugar, 'cuando', q.cuando, 'nota', q.nota, 'creada', q.creado_en) order by q.id)
      from public.quedadas q where q.creador_id = (select auth.uid())
    ), '[]'::jsonb),
    'quedadas_respuestas', coalesce((
      select jsonb_agg(jsonb_build_object('lugar', q.lugar, 'cuando', q.cuando, 'voy', r.voy) order by q.id)
      from public.quedada_respuestas r join public.quedadas q on q.id = r.quedada_id
      where r.usuario_id = (select auth.uid())
    ), '[]'::jsonb),
    'avisos_dispositivos', coalesce((
      select jsonb_agg(jsonb_build_object('idioma', s.idioma, 'desde', s.creado_en) order by s.id)
      from public.suscripciones_push s where s.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
