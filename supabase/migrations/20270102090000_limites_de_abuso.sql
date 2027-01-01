-- Topes para que una sola cuenta no pueda llenar la base de datos ni saturar
-- a los demás. Los encontró la prueba de ataque (ataque.test.sql) y su revisión.

-- ── 1. Consentimientos ──────────────────────────────────────────────────────
-- Los consentimientos se guardan con una fila por cambio (hay que poder
-- demostrarlos), y cada persona los inserta directamente. Sin límite, un
-- programa podía llenar la base de datos entera desde una sola cuenta.
--
--   · Repetir lo que ya está registrado no crea otra fila.
--   · Aceptar: 20 veces al día como mucho.
--   · Retirar se puede SIEMPRE: o crea la fila, o ya estaba retirado.

create or replace function public.limitar_consentimientos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ultimo public.consentimientos;
begin
  -- Si en este momento se está guardando un motivo sensible, se espera: así la
  -- retirada lo ve y lo limpia (al_retirar_consentimiento).
  if new.tipo = 'datos_sensibles' and not new.aceptado then
    perform 1 from public.perfiles where id = new.usuario_id for update;
  end if;
  -- Candado por persona: sin él, varias peticiones a la vez se lo saltan.
  perform pg_advisory_xact_lock(hashtext('consentimientos:' || new.usuario_id::text));
  select * into ultimo from public.consentimientos
  where usuario_id = new.usuario_id and tipo = new.tipo
  order by id desc limit 1;
  if ultimo.id is not null and ultimo.aceptado = new.aceptado
     and (ultimo.version = new.version or not new.aceptado) then
    -- Retirar otra vez no crea fila, pero sí vuelve a limpiar el dato.
    if new.tipo = 'datos_sensibles' and not new.aceptado then
      update public.perfiles set motivo = 'desconectar'
      where id = new.usuario_id and motivo = 'espiritual';
    end if;
    return null;
  end if;
  if new.aceptado and (
    select count(*) from public.consentimientos
    where usuario_id = new.usuario_id and aceptado and registrado_en > now() - interval '24 hours'
  ) >= 20 then
    raise exception 'Has cambiado tus permisos muchas veces hoy. Vuelve a intentarlo mañana.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.limitar_consentimientos() from public, anon, authenticated;

drop trigger if exists consentimientos_limite on public.consentimientos;
create trigger consentimientos_limite
  before insert on public.consentimientos
  for each row execute function public.limitar_consentimientos();

-- ── 2. Paradas del perfil ───────────────────────────────────────────────────
-- «<@» admite repetidos: una lista de un millón de «comer» era válida, y quien
-- abriera Descubre se la descargaba entera.
update public.perfiles
set paradas = array(select distinct unnest(paradas))
where cardinality(paradas) > 4;
alter table public.perfiles add constraint perfiles_paradas_tope check (cardinality(paradas) <= 4);

-- ── 3. Respuestas a una quedada ─────────────────────────────────────────────
-- Cada cambio avisa a todo el grupo: alternar «voy» y «no voy» sin parar
-- generaba avisos sin fin. 20 cambios por persona y quedada sobran.
alter table public.quedada_respuestas add column cambios smallint not null default 0;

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
     or q.cuando < now() - interval '1 hour' then
    raise exception 'Esa quedada ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  insert into public.quedada_respuestas as r (quedada_id, usuario_id, voy) values (p_id, yo, coalesce(p_voy, false))
  on conflict (quedada_id, usuario_id) do update set voy = excluded.voy, creado_en = now(), cambios = r.cambios + 1
  where r.voy is distinct from excluded.voy and r.cambios < 20;
  -- No se ha cambiado: o ya estaba así, o se ha llegado al tope.
  if not found and exists (
    select 1 from public.quedada_respuestas x
    where x.quedada_id = p_id and x.usuario_id = yo and x.voy is distinct from coalesce(p_voy, false)
  ) then
    raise exception 'Has cambiado tu respuesta muchas veces.' using errcode = 'P0001';
  end if;
end;
$$;

-- ── 4. Dispositivos con avisos ──────────────────────────────────────────────
-- El tope de 10 se contaba sin candado: varias peticiones a la vez lo pasaban.
create or replace function public.registrar_aviso_push(p_endpoint text, p_p256dh text, p_auth text, p_idioma text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
begin
  if yo is null then
    raise exception 'Sin sesión' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtext('avisos_push:' || yo::text));
  if (select count(*) from public.suscripciones_push where usuario_id = yo and endpoint <> p_endpoint) >= 10 then
    raise exception 'Demasiados dispositivos con avisos' using errcode = 'P0001';
  end if;
  -- Si el endpoint ya era de otra cuenta, solo se reasigna desde el mismo
  -- navegador (mismas claves); así nadie puede quedarse con el de otro.
  delete from public.suscripciones_push s
  where s.endpoint = p_endpoint
    and (s.usuario_id = yo or (s.p256dh = p_p256dh and s.auth = p_auth));
  if exists (select 1 from public.suscripciones_push s where s.endpoint = p_endpoint) then
    raise exception 'Dispositivo no válido' using errcode = 'insufficient_privilege';
  end if;
  insert into public.suscripciones_push (usuario_id, endpoint, p256dh, auth, idioma)
  values (yo, p_endpoint, p_p256dh, p_auth, coalesce(nullif(p_idioma, ''), 'es'));
end;
$$;
