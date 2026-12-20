-- El perfil no se borra suelto (anularía la moderación) y moderación no se juzga a sí misma.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000e1', 'eva@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000e2', 'mod@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
values ('00000000-0000-0000-0000-0000000000e1', 'eva', 30, current_date - interval '30 years', 'frances', current_date + 20, 20);
reset role;
update public.perfiles set oculto_por_moderacion = true where id = '00000000-0000-0000-0000-0000000000e1';

select pg_temp.como('00000000-0000-0000-0000-0000000000e1');
select throws_ok($$ delete from public.perfiles where id = '00000000-0000-0000-0000-0000000000e1' $$,
  '42501', null, 'el dueño no puede borrar su perfil por la API');
reset role;
select ok((select oculto_por_moderacion from public.perfiles where id = '00000000-0000-0000-0000-0000000000e1'),
  'la suspensión sigue en pie');
select ok(not has_table_privilege('authenticated', 'public.perfiles', 'DELETE'), 'authenticated no tiene DELETE');

-- Moderación y denuncia contra sí misma.
insert into public.moderadores (usuario_id) values ('00000000-0000-0000-0000-0000000000e2');
insert into public.denuncias (denunciante_id, denunciado_id, motivo)
values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2', 'acoso');
select set_config('prueba.denuncia', (select id from public.denuncias where denunciado_id = '00000000-0000-0000-0000-0000000000e2')::text, true);
select pg_temp.como('00000000-0000-0000-0000-0000000000e2');
select throws_ok(
  format('select public.moderar_denuncia(%s, %L, false)', current_setting('prueba.denuncia'), 'descartada'),
  '42501', null, 'moderación no resuelve denuncias contra sí misma');
reset role;
select is((select estado from public.denuncias where denunciado_id = '00000000-0000-0000-0000-0000000000e2'), 'pendiente',
  'la denuncia sigue pendiente');

select * from finish();
rollback;
