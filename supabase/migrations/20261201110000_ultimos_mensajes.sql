-- =============================================================================
-- Chats: el último mensaje de cada conversación (para la lista de Chats)
--   * Solo de conversaciones en las que se puede hablar (pueden_hablar:
--     conexión vigente, sin bloqueos), igual que conversacion().
--   * Un mensaje por conexión: el más reciente, en cualquier sentido.
-- =============================================================================

create or replace function public.ultimos_mensajes()
returns table (con uuid, mio boolean, texto text, creado_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (select (select auth.uid()) as id),
  todos as (
    select case when m.de_id = yo.id then m.a_id else m.de_id end as con,
           m.de_id = yo.id as mio, m.texto, m.creado_en, m.id
    from public.mensajes m, yo
    where yo.id is not null and (m.de_id = yo.id or m.a_id = yo.id)
  )
  select distinct on (t.con) t.con, t.mio, left(t.texto, 120), t.creado_en
  from todos t, yo
  where public.pueden_hablar(yo.id, t.con)
  order by t.con, t.id desc;
$$;
revoke all on function public.ultimos_mensajes() from public, anon;
grant execute on function public.ultimos_mensajes() to authenticated;
