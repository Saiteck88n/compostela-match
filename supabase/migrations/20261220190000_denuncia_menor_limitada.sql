-- Una sola denuncia de «posible menor» ocultaba a cualquiera al momento: una
-- cuenta recién creada podía usarlo para hacer desaparecer a quien quisiera.
-- Ahora la ocultación inmediata solo ocurre si quien denuncia:
--   * tiene la cuenta desde hace al menos un día,
--   * podía ver a esa persona (no se denuncia a ciegas por id),
--   * y no ha enviado ya 3 denuncias de este tipo en las últimas 24 horas.
-- Si no se cumple, la denuncia queda igualmente en la cola de moderación, la
-- primera de todas. Las tres denuncias de personas distintas siguen ocultando.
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
begin
  new.estado := 'pendiente';
  new.creado_en := now();

  select count(*), count(*) filter (where motivo = 'menor') into recientes, menores
  from public.denuncias
  where denunciante_id = new.denunciante_id and creado_en > now() - interval '24 hours';
  if recientes >= 10 then
    raise exception 'Has enviado muchas denuncias hoy. Si es urgente, llama al 112.'
      using errcode = 'P0001';
  end if;

  if new.motivo = 'menor'
     and menores < 3
     and public.puede_ver(new.denunciante_id, new.denunciado_id)
     and exists (
       select 1 from auth.users u
       where u.id = new.denunciante_id and u.created_at < now() - interval '24 hours'
     ) then
    update public.perfiles set oculto_por_moderacion = true where id = new.denunciado_id;
  end if;

  select count(distinct denunciante_id) + 1 into distintos
  from public.denuncias
  where denunciado_id = new.denunciado_id and estado = 'pendiente'
    and denunciante_id <> new.denunciante_id;
  if distintos >= 3 then
    update public.perfiles set oculto_por_moderacion = true where id = new.denunciado_id;
  end if;

  return new;
end;
$$;
