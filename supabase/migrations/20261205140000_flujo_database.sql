create extension if not exists pgcrypto with schema extensions;

create table if not exists public.flujo_estado (
  id text primary key check (id = 'principal'),
  revision bigint not null default 1,
  datos jsonb not null
);

insert into public.flujo_estado (id, revision, datos)
values (
  'principal',
  1,
  jsonb_build_object(
    'movimientos', '[]'::jsonb,
    'proyectos', '[]'::jsonb,
    'proveedores', '[]'::jsonb,
    'categorias', '[]'::jsonb,
    'trabajadores', '[]'::jsonb,
    'usuarios', '[]'::jsonb,
    'tarjetas', '[]'::jsonb
  )
)
on conflict (id) do nothing;

update public.flujo_estado
set datos = jsonb_set(
  datos,
  '{categorias}',
  jsonb_build_array(
    jsonb_build_object('id', 'CAT-1', 'nombre', 'Comida', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-2', 'nombre', 'Transporte', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-3', 'nombre', 'Flete', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-4', 'nombre', 'Materiales', 'tipo', 'expense', 'necesitaFacturaPorDefecto', true, 'activo', true),
    jsonb_build_object('id', 'CAT-5', 'nombre', 'Servicios', 'tipo', 'expense', 'necesitaFacturaPorDefecto', true, 'activo', true),
    jsonb_build_object('id', 'CAT-6', 'nombre', 'Adelanto', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-7', 'nombre', 'Viático', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-8', 'nombre', 'Agua', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-9', 'nombre', 'Bebida', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-10', 'nombre', 'Otros', 'tipo', 'expense', 'necesitaFacturaPorDefecto', false, 'activo', true),
    jsonb_build_object('id', 'CAT-11', 'nombre', 'Pago proyecto', 'tipo', 'income', 'necesitaFacturaPorDefecto', false, 'activo', true)
  ),
  true
)
where id = 'principal'
  and jsonb_array_length(coalesce(datos->'categorias', '[]'::jsonb)) = 0;

create table if not exists public.flujo_credenciales (
  usuario_id text primary key,
  nombre_usuario text not null unique,
  clave_hash text not null,
  rol text not null check (rol in ('worker', 'manager')),
  activo boolean not null default true,
  actualizado_en timestamptz not null default now()
);

create table if not exists public.flujo_sesiones (
  token_hash text primary key,
  usuario_id text not null references public.flujo_credenciales(usuario_id) on delete cascade,
  expira_en timestamptz not null,
  creada_en timestamptz not null default now()
);

alter table public.flujo_estado enable row level security;
alter table public.flujo_credenciales enable row level security;
alter table public.flujo_sesiones enable row level security;

revoke all on public.flujo_estado, public.flujo_credenciales, public.flujo_sesiones from anon, authenticated;
grant all on public.flujo_estado, public.flujo_credenciales, public.flujo_sesiones to service_role;

create or replace function public.flujo_verificar_credenciales(p_nombre text, p_clave text)
returns table (usuario_id text, nombre_usuario text, rol text)
language sql
security definer
set search_path = public, extensions
as $$
  select c.usuario_id, c.nombre_usuario, c.rol
  from public.flujo_credenciales c
  where c.activo
    and lower(trim(c.nombre_usuario)) = lower(trim(p_nombre))
    and c.clave_hash = extensions.crypt(p_clave, c.clave_hash)
  limit 1;
$$;

revoke all on function public.flujo_verificar_credenciales(text, text) from public, anon, authenticated;
grant execute on function public.flujo_verificar_credenciales(text, text) to service_role;

create or replace function public.flujo_actualizar_clave(p_usuario_id text, p_clave text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if nullif(trim(p_clave), '') is null then
    raise exception 'FLUJO_CLAVE_REQUERIDA';
  end if;

  update public.flujo_credenciales
  set clave_hash = extensions.crypt(p_clave, extensions.gen_salt('bf')),
      actualizado_en = now()
  where usuario_id = p_usuario_id and activo;

  if not found then
    raise exception 'FLUJO_USUARIO_NO_ENCONTRADO';
  end if;
end;
$$;

revoke all on function public.flujo_actualizar_clave(text, text) from public, anon, authenticated;
grant execute on function public.flujo_actualizar_clave(text, text) to service_role;

create or replace function public.flujo_guardar_estado(p_revision bigint, p_datos jsonb)
returns bigint
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  revision_actual bigint;
  usuario jsonb;
  usuarios_sin_claves jsonb;
  nueva_revision bigint;
  clave text;
begin
  select revision into revision_actual
  from public.flujo_estado
  where id = 'principal'
  for update;

  if revision_actual is null then
    raise exception 'FLUJO_ESTADO_NO_INICIALIZADO';
  end if;
  if revision_actual <> p_revision then
    raise exception 'FLUJO_REVISION_CONFLICT';
  end if;

  for usuario in select value from jsonb_array_elements(coalesce(p_datos->'usuarios', '[]'::jsonb))
  loop
    clave := nullif(usuario->>'contrasena', '');
    if clave is not null then
      insert into public.flujo_credenciales (
        usuario_id, nombre_usuario, clave_hash, rol, activo, actualizado_en
      )
      values (
        usuario->>'id',
        usuario->>'nombre',
        extensions.crypt(clave, extensions.gen_salt('bf')),
        usuario->>'rol',
        coalesce((usuario->>'activo')::boolean, true),
        now()
      )
      on conflict (usuario_id) do update set
        nombre_usuario = excluded.nombre_usuario,
        clave_hash = excluded.clave_hash,
        rol = excluded.rol,
        activo = excluded.activo,
        actualizado_en = now();
    else
      update public.flujo_credenciales
      set nombre_usuario = usuario->>'nombre',
          rol = usuario->>'rol',
          activo = coalesce((usuario->>'activo')::boolean, true),
          actualizado_en = now()
      where usuario_id = usuario->>'id';

      if not found and coalesce((usuario->>'activo')::boolean, true) then
        raise exception 'FLUJO_CLAVE_USUARIO_REQUERIDA';
      end if;
    end if;
  end loop;

  select coalesce(jsonb_agg(value - 'contrasena'), '[]'::jsonb)
  into usuarios_sin_claves
  from jsonb_array_elements(coalesce(p_datos->'usuarios', '[]'::jsonb));

  nueva_revision := revision_actual + 1;
  update public.flujo_estado
  set datos = jsonb_set(p_datos, '{usuarios}', usuarios_sin_claves, true),
      revision = nueva_revision
  where id = 'principal';

  return nueva_revision;
end;
$$;

revoke all on function public.flujo_guardar_estado(bigint, jsonb) from public, anon, authenticated;
grant execute on function public.flujo_guardar_estado(bigint, jsonb) to service_role;

create or replace function public.flujo_crear_gerencia_inicial(p_nombre text, p_clave text)
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  nuevo_usuario_id text;
  nueva_tarjeta_id text;
  nombre text := trim(p_nombre);
begin
  if nombre = '' or trim(p_clave) = '' then
    raise exception 'FLUJO_DATOS_INICIALES_REQUERIDOS';
  end if;

  if exists (select 1 from public.flujo_credenciales) then
    raise exception 'FLUJO_GERENCIA_YA_CONFIGURADA';
  end if;

  nuevo_usuario_id := 'USR-' || gen_random_uuid()::text;
  nueva_tarjeta_id := 'CARD-' || gen_random_uuid()::text;

  insert into public.flujo_credenciales (usuario_id, nombre_usuario, clave_hash, rol, activo)
  values (
    nuevo_usuario_id,
    nombre,
    extensions.crypt(p_clave, extensions.gen_salt('bf')),
    'manager',
    true
  );

  update public.flujo_estado
  set datos = jsonb_set(
    jsonb_set(
      jsonb_set(
        datos,
        '{usuarios}',
        coalesce(datos->'usuarios', '[]'::jsonb) || jsonb_build_array(
          jsonb_build_object('id', nuevo_usuario_id, 'nombre', nombre, 'rol', 'manager', 'activo', true)
        ),
        true
      ),
      '{tarjetas}',
      coalesce(datos->'tarjetas', '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object('id', nueva_tarjeta_id, 'usuarioId', nuevo_usuario_id, 'nombre', nombre, 'activo', true)
      ),
      true
    ),
    '{trabajadores}',
    coalesce(datos->'trabajadores', '[]'::jsonb) || jsonb_build_array(nombre),
    true
  ),
  revision = revision + 1
  where id = 'principal';
end;
$$;

revoke all on function public.flujo_crear_gerencia_inicial(text, text) from public, anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('facturas', 'facturas', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = excluded.allowed_mime_types;
