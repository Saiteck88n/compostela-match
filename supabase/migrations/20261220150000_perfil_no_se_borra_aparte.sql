-- Auditoría prepublicación (20/12/2026).
--
-- 1. El perfil ya no se puede borrar por la API. Borrarlo y volver a crearlo
--    anulaba la suspensión de moderación (oculto_por_moderacion volvía a false)
--    y reiniciaba contadores y límites (cambios de etapa, grupos creados,
--    verificaciones, expulsiones de grupos). La app nunca borra el perfil
--    suelto: se borra con la cuenta, en borrar_mi_cuenta (security definer).
revoke delete on public.perfiles from authenticated;
drop policy if exists "perfil: el dueño lo borra" on public.perfiles;

-- 2. Moderación no puede resolver denuncias contra sí misma.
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
  elsif p_estado = 'descartada' and not exists (
    select 1 from public.denuncias
    where denunciado_id = d.denunciado_id and estado in ('pendiente', 'confirmada')
  ) then
    update public.perfiles set oculto_por_moderacion = false where id = d.denunciado_id;
  end if;
end;
$$;
