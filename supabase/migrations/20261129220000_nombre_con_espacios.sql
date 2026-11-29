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

-- Contra la suplantación: "José Luis", "jose luis", "Jose_Luis" o "jose.luis"
-- son el mismo nombre. El esqueleto quita tildes (con translate, que es
-- inmutable, a diferencia de unaccent), pasa a minúsculas solo ASCII y quita
-- los separadores; dos perfiles no pueden compartir esqueleto.
create or replace function public.esqueleto_usuario(u text)
returns text
language sql
immutable
strict
parallel safe
set search_path = ''
as $$
  select pg_catalog.regexp_replace(
    pg_catalog.lower(pg_catalog.translate(u,
      'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖØòóôõöøÙÚÛÜùúûüÝýÿÑñÇçÆæÐðÞþß',
      'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuYyyNnCcAaDdTts')),
    '[_. -]', '', 'g');
$$;

create unique index perfiles_usuario_esqueleto on public.perfiles (public.esqueleto_usuario(usuario));
