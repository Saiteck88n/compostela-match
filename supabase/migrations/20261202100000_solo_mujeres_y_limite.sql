-- =============================================================================
-- Seguridad entre peregrinos
--   * «Solo mujeres»: una mujer puede elegir ver y ser vista solo por mujeres.
--     Se aplica en puede_ver, así que vale para Descubre, conexiones, chat,
--     fotos y grupos. Solo tiene efecto si el género del perfil es «mujer».
--   * Sin respuesta, como mucho 3 mensajes seguidos a una conexión.
-- =============================================================================

alter table public.perfiles add column solo_mujeres boolean not null default false;
grant update (solo_mujeres) on public.perfiles to authenticated;
grant insert (solo_mujeres) on public.perfiles to authenticated;

create or replace function public.puede_ver(yo uuid, otro uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select yo <> otro
    and exists (select 1 from public.perfiles p where p.id = yo and p.visible and not p.oculto_por_moderacion)
    and public.tiene_consentimiento(yo, 'terminos')
    and exists (select 1 from public.perfiles p where p.id = otro and p.visible and not p.oculto_por_moderacion)
    and public.tiene_consentimiento(otro, 'terminos')
    and not public.hay_bloqueo(yo, otro)
    -- «Solo mujeres» (lo activa una mujer): ni ve ni la ven quienes no lo son.
    and not exists (
      select 1 from public.perfiles a, public.perfiles b
      where a.id = yo and b.id = otro
        and ((a.solo_mujeres and a.genero = 'mujer' and b.genero <> 'mujer')
          or (b.solo_mujeres and b.genero = 'mujer' and a.genero <> 'mujer')));
$$;

create or replace function public.enviar_mensaje(p_a uuid, p_texto text)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  limpio text := public.limpiar_mensaje(p_texto);
  nuevo bigint;
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  if char_length(limpio) = 0 or char_length(limpio) > 1000 then
    raise exception 'El mensaje tiene que tener entre 1 y 1000 caracteres' using errcode = 'check_violation';
  end if;
  -- Candado por emisor (límite exacto) y por pareja (frente a bloqueos).
  perform pg_advisory_xact_lock(hashtext('mensajes:' || yo::text));
  perform public.bloquear_pareja(yo, p_a);
  if not public.pueden_hablar(yo, p_a) then
    raise exception 'Ya no podéis escribiros' using errcode = 'insufficient_privilege';
  end if;
  -- Anti-spam: 20 por minuto y 300 al día por persona.
  if (select count(*) from public.mensajes where de_id = yo and creado_en > now() - interval '1 minute') >= 20
     or (select count(*) from public.mensajes where de_id = yo and creado_en > now() - interval '24 hours') >= 300 then
    raise exception 'Vas muy rápido. Espera un poco antes de seguir escribiendo.' using errcode = 'P0001';
  end if;
  -- Sin respuesta, como mucho 3 mensajes: quien no contesta no recibe más.
  if not exists (select 1 from public.mensajes where de_id = p_a and a_id = yo)
     and (select count(*) from public.mensajes where de_id = yo and a_id = p_a) >= 3 then
    raise exception 'Espera a que te responda: puedes enviar hasta 3 mensajes antes de su primera respuesta.' using errcode = 'P0001';
  end if;

  insert into public.mensajes (de_id, a_id, texto) values (yo, p_a, limpio) returning id into nuevo;
  return nuevo;
end;
$$;
revoke all on function public.enviar_mensaje(uuid, text) from public, anon;
grant execute on function public.enviar_mensaje(uuid, text) to authenticated;
