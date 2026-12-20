-- Días disponibles: desde 1 (antes 5). La app ofrece una barra de 1 a 20 y
-- «más de 20» (21 a 45). El máximo no cambia.
alter table public.perfiles drop constraint perfiles_dias_check;
alter table public.perfiles add constraint perfiles_dias_check check (dias between 1 and 45);

alter table public.grupos drop constraint grupos_dias_check;
alter table public.grupos add constraint grupos_dias_check check (dias between 1 and 45);
