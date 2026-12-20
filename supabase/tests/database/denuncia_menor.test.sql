-- La denuncia de «posible menor» solo oculta al momento si quien denuncia es
-- una cuenta con al menos un día, ha coincidido con la persona y no abusa.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email, aud, role, created_at) values
  ('00000000-0000-0000-0000-0000000000a9', 'ana@test.local', 'authenticated', 'authenticated', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000b9', 'bea@test.local', 'authenticated', 'authenticated', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000c9', 'nueva@test.local', 'authenticated', 'authenticated', now()),
  ('00000000-0000-0000-0000-0000000000d9', 'dani@test.local', 'authenticated', 'authenticated', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000e9', 'eva@test.local', 'authenticated', 'authenticated', now() - interval '3 days'),
  ('00000000-0000-0000-0000-0000000000f9', 'fede@test.local', 'authenticated', 'authenticated', now() - interval '3 days');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;
create or replace function pg_temp.alta(uid uuid, nombre text) returns void language plpgsql as $$
begin
  perform pg_temp.como(uid);
  insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id)
  values (uid, nombre, 30, current_date - interval '30 years' - interval '10 days', 'frances');
  insert into public.consentimientos (usuario_id, tipo, version, aceptado) values (uid, 'terminos', '1', true);
end;
$$;
create or replace function pg_temp.oculto(uid uuid) returns boolean language sql as $$
  select oculto_por_moderacion from public.perfiles where id = uid;
$$;
select pg_temp.alta('00000000-0000-0000-0000-0000000000a9', 'ana');
select pg_temp.alta('00000000-0000-0000-0000-0000000000b9', 'bea');
select pg_temp.alta('00000000-0000-0000-0000-0000000000c9', 'nueva');
select pg_temp.alta('00000000-0000-0000-0000-0000000000d9', 'dani');
select pg_temp.alta('00000000-0000-0000-0000-0000000000e9', 'eva');
select pg_temp.alta('00000000-0000-0000-0000-0000000000f9', 'fede');

-- Contacto previo con Ana (y de Ana con la cuenta nueva).
reset role;
insert into public.interacciones (de_id, a_id, tipo) values
  ('00000000-0000-0000-0000-0000000000b9', '00000000-0000-0000-0000-0000000000a9', 'pasar'),
  ('00000000-0000-0000-0000-0000000000d9', '00000000-0000-0000-0000-0000000000a9', 'pasar'),
  ('00000000-0000-0000-0000-0000000000e9', '00000000-0000-0000-0000-0000000000a9', 'pasar'),
  ('00000000-0000-0000-0000-0000000000f9', '00000000-0000-0000-0000-0000000000a9', 'pasar'),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000c9', 'pasar');

-- Una cuenta recién creada no oculta a nadie, pero la denuncia queda.
select pg_temp.como('00000000-0000-0000-0000-0000000000c9');
insert into denuncias (denunciante_id, denunciado_id, motivo)
values ('00000000-0000-0000-0000-0000000000c9', '00000000-0000-0000-0000-0000000000a9', 'menor');
reset role;
select is(pg_temp.oculto('00000000-0000-0000-0000-0000000000a9'), false, 'cuenta nueva: no oculta al momento');
select is((select count(*) from denuncias where denunciado_id = '00000000-0000-0000-0000-0000000000a9')::int, 1,
  'pero la denuncia queda para moderación');

-- Una cuenta con antigüedad que puede ver a la persona sí la oculta.
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
insert into denuncias (denunciante_id, denunciado_id, motivo)
values ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000b9', 'menor');
reset role;
select is(pg_temp.oculto('00000000-0000-0000-0000-0000000000b9'), true, 'cuenta con antigüedad: oculta al momento');

-- Con 2 denuncias de este tipo en el día, la tercera ya no oculta.
select pg_temp.como('00000000-0000-0000-0000-0000000000a9');
insert into denuncias (denunciante_id, denunciado_id, motivo) values
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000d9', 'menor'),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000e9', 'menor'),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-0000000000f9', 'menor');
reset role;
select is(pg_temp.oculto('00000000-0000-0000-0000-0000000000d9'), true, 'la segunda del día todavía oculta');
select is(pg_temp.oculto('00000000-0000-0000-0000-0000000000e9'), false, 'la tercera del día ya no oculta');

select * from finish();
rollback;
