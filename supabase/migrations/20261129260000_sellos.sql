-- =============================================================================
-- Credencial: sellos de las etapas que has marcado
--   * Cada vez que marcas «Hoy estoy en la etapa N» queda un sello (ruta,
--     etapa, día). Es tu diario: solo lo ves tú y puedes borrarlo.
--   * No guarda ubicación: solo la etapa que tú eliges marcar.
--   * Se incluye en «Descargar mis datos» y se borra con la cuenta.
-- =============================================================================

create table public.sellos (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  ruta_id    text not null check (char_length(ruta_id) <= 40),
  etapa      smallint not null check (etapa between 1 and 200),
  dia        date not null,
  primary key (usuario_id, ruta_id, etapa)
);

alter table public.sellos enable row level security;
revoke all on public.sellos from anon, authenticated;
grant select, delete on public.sellos to authenticated;

create policy "sello: veo los míos"
  on public.sellos for select to authenticated
  using ((select auth.uid()) = usuario_id);
create policy "sello: borro los míos"
  on public.sellos for delete to authenticated
  using ((select auth.uid()) = usuario_id);

-- El sello lo pone el servidor al marcar la etapa (no se puede insertar a mano).
create or replace function public.sellar_etapa()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.etapa_hoy is not null and new.etapa_hoy is distinct from old.etapa_hoy then
    insert into public.sellos (usuario_id, ruta_id, etapa, dia)
    values (new.id, new.ruta_id, new.etapa_hoy, public.hoy())
    on conflict (usuario_id, ruta_id, etapa) do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.sellar_etapa() from public, anon, authenticated;

create trigger perfiles_sellar_etapa
  after update of etapa_hoy on public.perfiles
  for each row execute function public.sellar_etapa();

-- Descargar mis datos: añade los sellos.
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
                                          'organizo', g.creador_id = m.usuario_id, 'desde', m.creado_en))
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
    ), '[]'::jsonb)
  )
  where (select auth.uid()) is not null;
$$;
revoke all on function public.exportar_mis_datos() from public, anon;
grant execute on function public.exportar_mis_datos() to authenticated;
