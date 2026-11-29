-- Grupos de todas las rutas: alguien puede pensar en una ruta y acabar
-- haciendo otra. Descubrir muestra primero los de tu ruta y luego el resto;
-- pedir plaza ya no exige tener la misma ruta (quien organiza acepta o no).
-- default 30 -> 50: cambiar el valor por defecto obliga a recrear la función.

drop function if exists public.descubrir_grupos(int);

create or replace function public.descubrir_grupos(p_limite int default 50)
returns table (
  id                   bigint,
  nombre               text,
  descripcion          text,
  modo                 text,
  ritmo                text,
  ruta_id              text,
  semana_inicio        date,
  plazas               int,
  ocupadas             int,
  semanas_coincidencia int,
  puntuacion           int
)
language sql
stable
security definer
set search_path = ''
as $$
  with yo as (
    select * from public.perfiles where id = (select auth.uid())
  ), candidatos as (
    select g.*,
      (select count(*) from public.grupo_miembros m where m.grupo_id = g.id and m.estado = 'miembro')::int as n,
      public.semanas_coincidencia(yo.fecha_inicio, yo.dias, g.fecha_inicio, g.dias) as coincide,
      (g.ritmo = yo.ritmo) as mismo_ritmo,
      (g.modo = yo.modo) as mismo_modo,
      (g.ruta_id = yo.ruta_id) as misma_ruta
    from public.grupos g, yo
    where public.puede_participar(yo.id)
      and public.grupo_vigente(g)
      and public.puede_participar(g.creador_id)
      -- Ni los míos, ni los que ya pedí, ni donde me rechazaron.
      and not exists (select 1 from public.grupo_miembros m where m.grupo_id = g.id and m.usuario_id = yo.id)
      and not public.bloqueo_en_grupo(g.id, yo.id)
  )
  select c.id, c.nombre, c.descripcion, c.modo, c.ritmo, c.ruta_id,
    date_trunc('week', c.fecha_inicio)::date, c.plazas::int, c.n, c.coincide,
    least(99, 10 + least(c.coincide, 4) * 12
      + case when c.mismo_ritmo then 20 else 0 end
      + case when c.mismo_modo then 21 else 0 end)::int as puntuacion
  from candidatos c
  where c.n < c.plazas
  -- Primero los de mi ruta; luego los de las demás, por afinidad.
  order by c.misma_ruta desc, puntuacion desc, c.creado_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 100);
$$;
revoke all on function public.descubrir_grupos(int) from public, anon;
grant execute on function public.descubrir_grupos(int) to authenticated;

create or replace function public.solicitar_unirse(p_grupo bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yo uuid := (select auth.uid());
  g public.grupos;
  actual text;
begin
  if not public.puede_participar(yo) then
    raise exception 'Completa tu perfil y hazlo visible para unirte a grupos' using errcode = 'insufficient_privilege';
  end if;
  perform pg_advisory_xact_lock(hashtext('solicitudes:' || yo::text));
  perform public.bloquear_grupo(p_grupo);
  select * into g from public.grupos where id = p_grupo;
  select estado into actual from public.grupo_miembros where grupo_id = p_grupo and usuario_id = yo;
  if actual in ('pendiente', 'miembro') then
    return;  -- ya está hecho
  end if;
  -- Mismo error para "no existe", "bloqueo" o "rechazado": no se puede
  -- deducir nada de quién está dentro. La ruta ya no limita: se puede pedir
  -- plaza en un grupo de otra ruta (quien organiza decide).
  if g.id is null or actual = 'rechazado' or not public.grupo_vigente(g)
     or not public.puede_participar(g.creador_id)
     or public.bloqueo_en_grupo(p_grupo, yo) then
    raise exception 'Ese grupo ya no está disponible' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from public.grupo_miembros where grupo_id = p_grupo and estado = 'miembro') >= g.plazas then
    raise exception 'El grupo está completo.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.grupo_miembros where usuario_id = yo and estado = 'pendiente') >= 10 then
    raise exception 'Tienes muchas solicitudes pendientes. Espera a que te respondan.' using errcode = 'P0001';
  end if;
  insert into public.grupo_miembros (grupo_id, usuario_id, estado) values (p_grupo, yo, 'pendiente');
end;
$$;
revoke all on function public.solicitar_unirse(bigint) from public, anon;
grant execute on function public.solicitar_unirse(bigint) to authenticated;
