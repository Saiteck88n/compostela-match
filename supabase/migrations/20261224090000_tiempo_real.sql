-- Chat y avisos en tiempo real, sin preguntar cada pocos segundos.
--
-- Cada persona escucha un solo canal privado, «usuario:<su id>». Cuando pasa
-- algo que le afecta, la base de datos le manda un «toque» que solo dice QUÉ
-- mirar (chat, grupo o quedada): nunca el texto, ni quién escribe, ni dónde.
-- La app pide entonces los datos por las funciones de siempre, que vuelven a
-- comprobar permisos, bloqueos y moderación. Así, aunque Realtime recuerde un
-- permiso hasta que caduque la sesión, por el canal no se puede leer nada.

-- ---------------------------------------------------------------------------
-- Quién puede escuchar: solo su dueño. No hay política de insert, así que
-- desde la app nadie puede mandar toques; solo la base de datos.
-- ---------------------------------------------------------------------------
create policy "cada persona escucha su canal"
on realtime.messages for select to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and (select realtime.topic()) = 'usuario:' || (select auth.uid())::text
);

-- ---------------------------------------------------------------------------
-- Mandar un toque. realtime.send no lanza errores (solo avisa en el registro):
-- si Realtime falla, el mensaje se guarda igual y la app lo verá al refrescar.
-- ---------------------------------------------------------------------------
create function public.dar_toque(p_a uuid, p_que text)
returns void
language sql
security definer
set search_path = ''
as $$
  select realtime.send(jsonb_build_object('que', p_que), 'toque', 'usuario:' || p_a::text, true)
  where p_a is not null and p_que in ('chat', 'grupo', 'quedada');
$$;

-- Mensaje privado: a quien lo recibe.
create function public.toque_mensaje()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.dar_toque(new.a_id, 'chat');
  return null;
end;
$$;
create trigger mensajes_toque after insert on public.mensajes
for each row execute function public.toque_mensaje();

-- «Leído»: a quien escribió, y solo si los dos confirman la lectura. Sin esa
-- condición, el toque delataría que la otra persona ha abierto el chat. Uno por
-- persona, aunque se marquen muchos mensajes a la vez.
create function public.toque_leidos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.dar_toque(x.de_id, 'chat')
  from (
    select distinct n.de_id, n.a_id
    from nuevas n join viejas v on v.id = n.id
    where v.leido_en is null and n.leido_en is not null
  ) x
  where (select bool_and(p.confirmar_lectura) from public.perfiles p where p.id in (x.de_id, x.a_id));
  return null;
end;
$$;
create trigger mensajes_toque_leidos after update on public.mensajes
referencing old table as viejas new table as nuevas
for each statement execute function public.toque_leidos();

-- Mensaje de grupo: al resto de miembros, menos a quien tiene un bloqueo con
-- quien escribe (no verá el mensaje: tampoco debe notar que lo ha habido).
create function public.toque_mensaje_grupo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.dar_toque(m.usuario_id, 'grupo')
  from public.grupo_miembros m
  where m.grupo_id = new.grupo_id and m.estado = 'miembro' and m.usuario_id <> new.de_id
    and not public.hay_bloqueo(m.usuario_id, new.de_id);
  return null;
end;
$$;
create trigger grupo_mensajes_toque after insert on public.grupo_mensajes
for each row execute function public.toque_mensaje_grupo();

-- Plazas: a quien organiza cuando alguien pide plaza, y a quien la pidió
-- cuando le aceptan. Un rechazo no se avisa.
create function public.toque_plaza()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.estado is not distinct from old.estado then
    return null;
  end if;
  if new.estado = 'pendiente' then
    perform public.dar_toque(g.creador_id, 'grupo')
    from public.grupos g
    where g.id = new.grupo_id and public.puede_ver(g.creador_id, new.usuario_id);
  elsif new.estado = 'miembro' and tg_op = 'UPDATE' then
    perform public.dar_toque(new.usuario_id, 'grupo');
  end if;
  return null;
end;
$$;
create trigger grupo_miembros_toque after insert or update of estado on public.grupo_miembros
for each row execute function public.toque_plaza();

-- A quién le interesa un cambio en una quedada: a quien puede verla, menos a
-- quien lo ha hecho. Una quedada recién cancelada cuenta como visible.
create function public.toque_a_la_quedada(q public.quedadas, p_autor uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  q.cancelada_en := null;
  perform public.dar_toque(u.id, 'quedada')
  from (
    select q.creador_id as id
    union
    select q.con_id where q.con_id is not null
    union
    select m.usuario_id from public.grupo_miembros m where m.grupo_id = q.grupo_id and m.estado = 'miembro'
  ) u
  where u.id is distinct from p_autor
    and public.puede_ver_quedada(q, u.id)
    and not public.hay_bloqueo(u.id, p_autor);
end;
$$;

create function public.toque_quedada()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or (old.cancelada_en is null and new.cancelada_en is not null) then
    perform public.toque_a_la_quedada(new, new.creador_id);
  end if;
  return null;
end;
$$;
create trigger quedadas_toque after insert or update of cancelada_en on public.quedadas
for each row execute function public.toque_quedada();

create function public.toque_respuesta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  q public.quedadas;
begin
  select * into q from public.quedadas where id = new.quedada_id;
  -- El «voy» automático de quien propone ya va con el toque de la quedada.
  if q.id is not null and new.usuario_id <> q.creador_id then
    perform public.toque_a_la_quedada(q, new.usuario_id);
  end if;
  return null;
end;
$$;
create trigger quedada_respuestas_toque after insert or update on public.quedada_respuestas
for each row execute function public.toque_respuesta();

-- Todo esto es interno: desde la app no se puede llamar.
revoke execute on function public.dar_toque(uuid, text) from public, anon, authenticated;
revoke execute on function public.toque_mensaje() from public, anon, authenticated;
revoke execute on function public.toque_leidos() from public, anon, authenticated;
revoke execute on function public.toque_mensaje_grupo() from public, anon, authenticated;
revoke execute on function public.toque_plaza() from public, anon, authenticated;
revoke execute on function public.toque_a_la_quedada(public.quedadas, uuid) from public, anon, authenticated;
revoke execute on function public.toque_quedada() from public, anon, authenticated;
revoke execute on function public.toque_respuesta() from public, anon, authenticated;
