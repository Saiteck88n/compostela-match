-- Beta: cambiar de ruta no tiene límite; cambiar las fechas, sí (5 al día).
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(5);

insert into auth.users (id, email, aud, role) values
  ('00000000-0000-0000-0000-0000000000f9', 'fina@test.local', 'authenticated', 'authenticated');
select set_config('request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-0000000000f9', 'role', 'authenticated')::text, true);
set local role authenticated;
insert into public.perfiles (id, usuario, edad, fecha_nacimiento, ruta_id, fecha_inicio, dias)
values ('00000000-0000-0000-0000-0000000000f9', 'fina', 30, current_date - interval '30 years', 'frances', current_date + 20, 20);

select lives_ok($$
  do $b$ begin
    for i in 1..12 loop
      update public.perfiles set ruta_id = case when i % 2 = 0 then 'frances' else 'ingles' end
      where id = '00000000-0000-0000-0000-0000000000f9';
    end loop;
  end $b$ $$, 'en la beta se puede cambiar de ruta las veces que haga falta');
select lives_ok($$
  do $b$ begin
    for i in 1..30 loop
      update public.perfiles set dias = 10 + i where id = '00000000-0000-0000-0000-0000000000f9';
    end loop;
  end $b$ $$, 'las fechas y los días, hasta 30 veces al día');
select throws_ok($$ update public.perfiles set dias = 10 where id = '00000000-0000-0000-0000-0000000000f9' $$,
  'P0001', null, 'a la siguiente, no');
select throws_ok($$ update public.perfiles set dias = 10, ruta_id = 'ingles' where id = '00000000-0000-0000-0000-0000000000f9' $$,
  'P0001', null, 'ni cambiando también la ruta');

-- Al acabar la beta, la ruta vuelve a contar.
reset role;
create or replace function public.premium_en_beta() returns boolean language sql stable set search_path = '' as $$ select false $$;
set local role authenticated;
select throws_ok($$ update public.perfiles set ruta_id = 'ingles' where id = '00000000-0000-0000-0000-0000000000f9' $$,
  'P0001', null, 'sin beta, cambiar de ruta también tiene límite');

select * from finish();
rollback;
