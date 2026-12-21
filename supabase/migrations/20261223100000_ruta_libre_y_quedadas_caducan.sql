-- =============================================================================
-- 1. Beta: cambiar de ruta sin límite
--   * El límite de 5 cambios de viaje al día evita deducir fechas ajenas
--     probando las propias: se mantiene para las fechas y los días.
--   * Cambiar solo de ruta no cuenta mientras dure la beta (premium_en_beta).
--     Al acabar la beta vuelve a contar, sin tocar nada más.
-- 2. Las quedadas desaparecen 1 hora después de la hora prevista
--   * Antes seguían 6 horas en el chat y 3 en Hoy. La hora de margen es para
--     quien llega tarde. Se borran del todo a los 7 días, como hasta ahora.
-- =============================================================================

-- «security definer»: el disparador consulta premium_en_beta sea quien sea
-- quien actualiza la fila. Solo lee y cambia la propia fila.
create or replace function public.limitar_cambios_viaje()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cambia_ruta boolean := new.ruta_id is distinct from old.ruta_id;
  cambian_fechas boolean := new.fecha_inicio is distinct from old.fecha_inicio or new.dias is distinct from old.dias;
begin
  -- Una etapa marcada en otra ruta no significa nada en la nueva.
  if cambia_ruta then
    new.etapa_hoy := null;
  end if;
  if cambian_fechas or (cambia_ruta and not public.premium_en_beta()) then
    if old.cambios_viaje_dia is null or old.cambios_viaje_dia < public.hoy() then
      new.cambios_viaje := 0;
      new.cambios_viaje_dia := public.hoy();
    end if;
    new.cambios_viaje := new.cambios_viaje + 1;
    if new.cambios_viaje > 5 then
      raise exception 'Has cambiado tu viaje muchas veces hoy. Vuelve a intentarlo mañana.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_cambios_viaje() from public, anon, authenticated;

-- Quedadas de un chat o de un grupo (hasta 1 hora después de la hora prevista).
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
    where q.cuando > now() - interval '1 hour'
      and ((p_con is not null and ((q.creador_id = yo and q.con_id = p_con) or (q.creador_id = p_con and q.con_id = yo)))
        or (p_grupo is not null and q.grupo_id = p_grupo))
      and public.puede_ver_quedada(q, yo)
    order by q.cuando
    limit 20;
end;
$$;
revoke all on function public.quedadas_de(uuid, bigint) from public, anon;
grant execute on function public.quedadas_de(uuid, bigint) to authenticated;

-- Para Hoy: mis próximas quedadas (a las que voy), hasta 7 días vista.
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
  where q.cuando between now() - interval '1 hour' and now() + interval '7 days'
    and public.puede_ver_quedada(q, (select auth.uid()))
  order by q.cuando
  limit 10;
$$;
revoke all on function public.mis_quedadas() from public, anon;
grant execute on function public.mis_quedadas() to authenticated;
