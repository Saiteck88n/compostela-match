-- Nombres de usuario compuestos ("José Luis"): se admiten espacios sueltos
-- entre palabras y letras con tilde, ñ y ç. Mismos rangos que el cliente
-- (packages/core/src/validacion.ts, USUARIO_VALIDO); sin espacios en los
-- extremos ni dobles, para que nadie se haga pasar por otro con "Ana  Camino".

do $$
declare
  r record;
begin
  -- Las restricciones originales no tienen nombre fijo: se buscan por su texto.
  for r in
    select conname
      from pg_constraint
     where conrelid = 'public.perfiles'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) like '%usuario ~%'
  loop
    execute format('alter table public.perfiles drop constraint %I', r.conname);
  end loop;
end
$$;

alter table public.perfiles
  add constraint perfiles_usuario_caracteres check (
    usuario ~ '^[A-Za-z0-9_.\-À-ÖØ-öø-ÿ]+( [A-Za-z0-9_.\-À-ÖØ-öø-ÿ]+)*$'
    and usuario = normalize(usuario, NFC)
  );
