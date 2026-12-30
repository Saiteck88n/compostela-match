-- El nombre se elige una vez; el resto del perfil se sigue pudiendo cambiar.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select plan(4);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-000000000af1', 'fija@test.local', 'authenticated', 'authenticated');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000af1","role":"authenticated"}', true);
set local role authenticated;
insert into perfiles (id, usuario, edad, fecha_nacimiento, ruta_id)
values ('00000000-0000-0000-0000-000000000af1', 'fija', 30, current_date - interval '30 years', 'frances');

select throws_ok($$ update perfiles set usuario = 'otra' where id = auth.uid() $$, 'P0001', null, 'no se puede cambiar el nombre');
select throws_ok($$ update perfiles set usuario = 'FIJA' where id = auth.uid() $$, 'P0001', null, 'ni solo las mayúsculas');
select lives_ok($$ update perfiles set usuario = 'fija', descripcion = 'Hola' where id = auth.uid() $$,
  'guardar el perfil con el mismo nombre funciona');
reset role;
select lives_ok($$ update perfiles set usuario = 'corregida' where id = '00000000-0000-0000-0000-000000000af1' $$,
  'el equipo sí puede corregirlo');
select * from finish();
rollback;
