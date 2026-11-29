-- Borra todos los bots de prueba (cuentas, perfiles, grupos, mensajes e
-- interacciones caen en cascada). Se ejecuta a mano en el editor SQL.
delete from auth.users
where id in (select id from public.perfiles where es_bot)
   or email like '%@bots.compostela.invalid';
