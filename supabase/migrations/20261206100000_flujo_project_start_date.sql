alter table public.flujo_proyectos
  add column if not exists fecha_inicio date;

create or replace function public.flujo_guardar_estado_con_fechas(p_revision bigint, p_datos jsonb)
returns bigint
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  nueva_revision bigint;
begin
  nueva_revision := public.flujo_guardar_estado(p_revision, p_datos);

  update public.flujo_proyectos proyecto
  set fecha_inicio = nullif(item->>'fechaInicio', '')::date
  from jsonb_array_elements(coalesce(p_datos->'proyectos', '[]'::jsonb)) as entries(item)
  where proyecto.id = item->>'id';

  return nueva_revision;
end;
$$;

revoke all on function public.flujo_guardar_estado_con_fechas(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.flujo_guardar_estado_con_fechas(bigint, jsonb) to service_role;

update storage.buckets
set allowed_mime_types = array['image/jpeg']
where id = 'facturas';
