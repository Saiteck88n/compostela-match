-- «Envíanos tu opinión»: llega al equipo, nadie más la lee, como mucho 5 al día.
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000b9', 'bea9@test.local', 'authenticated', 'authenticated');

create or replace function pg_temp.como(uid uuid) returns void language sql as $$
  reset role;
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
$$;

select pg_temp.como('00000000-0000-0000-0000-0000000000b9');
select throws_ok($$ select enviar_opinion('hola') $$, '42501', null, 'sin perfil no se envía');
insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, dias, modo)
values ('00000000-0000-0000-0000-0000000000b9', 'bea_nueve', 30, current_date - interval '30 years', 'frances', 30, 'pie');

select lives_ok($$ select enviar_opinion('  Me gusta mucho  ') $$, 'Bea envía su opinión');
select throws_ok($$ select * from opiniones $$, '42501', null, 'nadie lee las opiniones por la API');
select is(exportar_mis_datos() -> 'opiniones' -> 0 ->> 'texto', 'Me gusta mucho',
  'su opinión sale en la exportación de sus datos, sin espacios de más');
select throws_ok($$ do $do$ begin for i in 1..5 loop perform public.enviar_opinion('otra'); end loop; end $do$ $$,
  'P0001', 'Has enviado muchas opiniones hoy. Vuelve mañana.', 'la sexta del día no se puede');

select * from finish();
rollback;
