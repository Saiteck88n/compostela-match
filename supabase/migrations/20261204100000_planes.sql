-- Planes Standard y Premium («Pase del Camino»).
--
-- Modelo decidido (3/12/2026): suscripción. Aún no se cobra: durante la beta
-- todo el mundo tiene Premium gratis. Cuando se cobre, solo escribirá en
-- `derechos` el webhook de la pasarela de pago, con la clave de servicio.
-- Nunca es de pago lo que da seguridad ni el contacto básico
-- (docs/propuestas/modelo-standard-premium.md).

create table public.derechos (
  id          bigint generated always as identity primary key,
  usuario_id  uuid not null references auth.users (id) on delete cascade,
  plan        text not null check (plan in ('premium')),
  valido_hasta timestamptz not null,
  -- 'beta', 'stripe', 'regalo'... (sin datos de pago: esos se quedan en la pasarela).
  origen      text not null check (char_length(origen) between 1 and 30),
  creado_en   timestamptz not null default now()
);
create index derechos_usuario on public.derechos (usuario_id, valido_hasta desc);

alter table public.derechos enable row level security;
-- Cada cual ve los suyos; nadie escribe desde la app.
create policy derechos_ver_propios on public.derechos
  for select to authenticated using (usuario_id = (select auth.uid()));
revoke all on public.derechos from anon, authenticated;
grant select on public.derechos to authenticated;

-- ¿Hay Premium gratis para todos? (beta). Cambiar a false cuando se cobre.
-- `stable` (no `immutable`) para que el cambio se note sin cachés de planes.
create or replace function public.premium_en_beta()
returns boolean
language sql
stable
set search_path = ''
as $$ select true $$;
revoke all on function public.premium_en_beta() from public, anon;
grant execute on function public.premium_en_beta() to authenticated;

-- ¿Tiene esta persona Premium ahora? Para usar EN EL SERVIDOR en las
-- funciones que limiten algo según el plan. Solo se puede llamar desde
-- funciones `security definer` (no tiene permiso para `authenticated`).
create or replace function public.tiene_premium(u uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.premium_en_beta()
      or exists (select 1 from public.derechos d
                 where d.usuario_id = u and d.valido_hasta > now());
$$;
revoke all on function public.tiene_premium(uuid) from public, anon, authenticated;

-- Tu plan, para la app: {plan, hasta, beta}.
create or replace function public.mi_plan()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (select (select auth.uid()) as u),
  pagado as (
    select max(d.valido_hasta) as hasta
    from public.derechos d, yo
    where d.usuario_id = yo.u and d.valido_hasta > now()
  )
  select jsonb_build_object(
    'plan', case when (select u from yo) is not null and public.tiene_premium((select u from yo))
                 then 'premium' else 'standard' end,
    'hasta', (select hasta from pagado),
    'beta', public.premium_en_beta() and (select hasta from pagado) is null
  );
$$;
revoke all on function public.mi_plan() from public, anon;
grant execute on function public.mi_plan() to authenticated;

-- Descargar mis datos: añade tus pases (derechos).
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
    ), '[]'::jsonb),
    'pases', coalesce((
      select jsonb_agg(jsonb_build_object('plan', d.plan, 'valido_hasta', d.valido_hasta, 'origen', d.origen,
                                          'creado_en', d.creado_en) order by d.id)
      from public.derechos d where d.usuario_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
