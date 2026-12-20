-- ===========================================================================
-- Yagora · El saludo de los bots de prueba usa el nombre nuevo de la app.
-- Misma función que en 20261129230000_bots.sql; solo cambia el texto.
-- ===========================================================================

create or replace function public.bot_responde_juntos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.tipo = 'juntos' and public.es_bot(new.a_id) and not public.es_bot(new.de_id) then
    insert into public.interacciones (de_id, a_id, tipo)
    values (new.a_id, new.de_id, 'juntos')
    on conflict (de_id, a_id) do update set tipo = 'juntos';
    if not exists (select 1 from public.mensajes m where m.de_id = new.a_id and m.a_id = new.de_id) then
      insert into public.mensajes (de_id, a_id, texto)
      values (new.a_id, new.de_id,
        '🤖 ¡Hola! Soy un bot de prueba de Yagora, no una persona. Estoy aquí para que veas cómo funcionan las conexiones y el chat.');
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.bot_responde_juntos() from public, anon, authenticated;

-- Los saludos ya enviados por los bots también cambian de nombre (solo los de bots).
update public.mensajes m
set texto = replace(m.texto, 'bot de prueba de Compostela Match', 'bot de prueba de Yagora')
where public.es_bot(m.de_id)
  and m.texto like '%bot de prueba de Compostela Match%';
