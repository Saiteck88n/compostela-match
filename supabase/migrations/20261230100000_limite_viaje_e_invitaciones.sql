-- =============================================================================
-- 1. Cambios de fechas o días del viaje: de 5 a 30 al día
--   * Con 5, quien estaba planificando se quedaba bloqueado. El límite no se
--     quita del todo porque evita deducir las fechas de otra persona probando
--     muchas fechas propias.
-- 2. Al invitar a alguien a un grupo, su app se entera al momento (número rojo)
-- =============================================================================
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
    if new.cambios_viaje > 30 then
      raise exception 'Has cambiado tu viaje muchas veces hoy. Vuelve a intentarlo mañana.'
        using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.limitar_cambios_viaje() from public, anon, authenticated;

-- El toque no dice de quién ni a qué grupo: solo «mira tus grupos».
create function public.toque_invitacion_grupo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.invitacion_en_pie(new) then
    perform public.dar_toque(new.usuario_id, 'grupo');
  end if;
  return null;
exception when others then
  raise warning 'toque_invitacion_grupo: %', sqlstate;
  return null;
end;
$$;
revoke all on function public.toque_invitacion_grupo() from public, anon, authenticated;
create trigger grupo_invitados_toque after insert on public.grupo_invitados
for each row execute function public.toque_invitacion_grupo();
