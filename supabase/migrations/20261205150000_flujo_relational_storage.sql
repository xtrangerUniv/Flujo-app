begin;

create table public.flujo_estado_revision (
  id text primary key check (id = 'principal'),
  revision bigint not null
);

insert into public.flujo_estado_revision (id, revision)
select id, revision
from public.flujo_estado
where id = 'principal';

create table public.flujo_proyectos (
  id text primary key,
  nombre text not null,
  cliente text not null default '',
  activo boolean not null default true,
  finalizado boolean not null default false,
  fecha_limite date,
  fecha_creacion timestamptz not null default now()
);

create table public.flujo_proveedores (
  id text primary key,
  nombre_comercial text not null default '',
  razon_social text not null default '',
  ruc text not null default '',
  activo boolean not null default true,
  fecha_creacion timestamptz not null default now(),
  constraint flujo_proveedores_identificador_requerido check (
    nullif(trim(nombre_comercial), '') is not null
    or nullif(trim(razon_social), '') is not null
    or nullif(trim(ruc), '') is not null
  )
);

create table public.flujo_categorias (
  id text primary key,
  nombre text not null,
  tipo text not null check (tipo in ('expense', 'income', 'transfer')),
  necesita_factura_por_defecto boolean not null default false,
  activo boolean not null default true
);

create table public.flujo_tarjetas (
  id text primary key,
  usuario_id text not null references public.flujo_credenciales(usuario_id),
  nombre text not null,
  activo boolean not null default true
);

create table public.flujo_movimientos (
  id text primary key,
  fecha date not null,
  proyecto_id text references public.flujo_proyectos(id) on delete set null,
  proyecto text not null default '',
  categoria_id text references public.flujo_categorias(id) on delete set null,
  categoria text not null default '',
  monto numeric not null,
  tipo text not null check (tipo in ('expense', 'income', 'transfer')),
  descripcion text not null default '',
  persona text not null default '',
  persona_usuario_id text references public.flujo_credenciales(usuario_id) on delete set null,
  creado_por text not null default '',
  creado_por_usuario_id text references public.flujo_credenciales(usuario_id) on delete set null,
  factura_estado text not null default 'none' check (factura_estado in ('none', 'done')),
  proveedor_id text references public.flujo_proveedores(id) on delete set null,
  proveedor text not null default '',
  numero_factura text not null default '',
  foto_factura_path text not null default '',
  nombre_foto_factura text not null default '',
  fecha_creacion timestamptz not null default now(),
  fecha_modificacion timestamptz not null default now(),
  activo boolean not null default true,
  tarjeta_id text references public.flujo_tarjetas(id) on delete set null,
  tarjeta_destino_id text references public.flujo_tarjetas(id) on delete set null
);

create index flujo_movimientos_fecha_idx on public.flujo_movimientos (fecha desc);
create index flujo_movimientos_proyecto_idx on public.flujo_movimientos (proyecto_id);
create index flujo_movimientos_categoria_idx on public.flujo_movimientos (categoria_id);
create index flujo_movimientos_proveedor_idx on public.flujo_movimientos (proveedor_id);
create index flujo_movimientos_persona_idx on public.flujo_movimientos (persona_usuario_id);
create index flujo_movimientos_gasto_duplicado_idx
  on public.flujo_movimientos (fecha, categoria_id, proyecto_id, monto)
  where activo and tipo = 'expense';
create index flujo_movimientos_factura_duplicada_idx
  on public.flujo_movimientos (lower(trim(proveedor)), lower(trim(numero_factura)), fecha)
  where activo and tipo = 'expense';
create index flujo_tarjetas_usuario_idx on public.flujo_tarjetas (usuario_id);

insert into public.flujo_proyectos (
  id, nombre, cliente, activo, finalizado, fecha_limite, fecha_creacion
)
select
  item->>'id',
  item->>'nombre',
  coalesce(item->>'cliente', ''),
  coalesce((item->>'activo')::boolean, true),
  coalesce((item->>'finalizado')::boolean, false),
  nullif(item->>'fechaLimite', '')::date,
  coalesce(nullif(item->>'fechaCreacion', '')::timestamptz, now())
from public.flujo_estado state
cross join lateral jsonb_array_elements(coalesce(state.datos->'proyectos', '[]'::jsonb)) as entries(item);

insert into public.flujo_proveedores (
  id, nombre_comercial, razon_social, ruc, activo, fecha_creacion
)
select
  item->>'id',
  coalesce(item->>'nombreComercial', ''),
  coalesce(item->>'razonSocial', ''),
  coalesce(item->>'ruc', ''),
  coalesce((item->>'activo')::boolean, true),
  coalesce(nullif(item->>'fechaCreacion', '')::timestamptz, now())
from public.flujo_estado state
cross join lateral jsonb_array_elements(coalesce(state.datos->'proveedores', '[]'::jsonb)) as entries(item);

insert into public.flujo_categorias (
  id, nombre, tipo, necesita_factura_por_defecto, activo
)
select
  item->>'id',
  item->>'nombre',
  item->>'tipo',
  coalesce((item->>'necesitaFacturaPorDefecto')::boolean, false),
  coalesce((item->>'activo')::boolean, true)
from public.flujo_estado state
cross join lateral jsonb_array_elements(coalesce(state.datos->'categorias', '[]'::jsonb)) as entries(item);

insert into public.flujo_tarjetas (id, usuario_id, nombre, activo)
select
  item->>'id',
  item->>'usuarioId',
  item->>'nombre',
  coalesce((item->>'activo')::boolean, true)
from public.flujo_estado state
cross join lateral jsonb_array_elements(coalesce(state.datos->'tarjetas', '[]'::jsonb)) as entries(item);

insert into public.flujo_movimientos (
  id, fecha, proyecto_id, proyecto, categoria_id, categoria, monto, tipo,
  descripcion, persona, persona_usuario_id, creado_por, creado_por_usuario_id,
  factura_estado, proveedor_id, proveedor, numero_factura, foto_factura_path,
  nombre_foto_factura, fecha_creacion, fecha_modificacion, activo,
  tarjeta_id, tarjeta_destino_id
)
select
  item->>'id',
  (item->>'fecha')::date,
  (select project.id from public.flujo_proyectos project
   where lower(trim(project.nombre)) = lower(trim(coalesce(item->>'proyecto', '')))
   limit 1),
  coalesce(item->>'proyecto', ''),
  (select category.id from public.flujo_categorias category
   where lower(trim(category.nombre)) = lower(trim(coalesce(item->>'categoria', '')))
     and category.tipo = item->>'tipo'
   limit 1),
  coalesce(item->>'categoria', ''),
  (item->>'monto')::numeric,
  item->>'tipo',
  coalesce(item->>'descripcion', ''),
  coalesce(item->>'persona', ''),
  (select credential.usuario_id from public.flujo_credenciales credential
   where lower(trim(credential.nombre_usuario)) = lower(trim(coalesce(item->>'persona', '')))
   limit 1),
  coalesce(item->>'creadoPor', ''),
  (select credential.usuario_id from public.flujo_credenciales credential
   where lower(trim(credential.nombre_usuario)) = lower(trim(coalesce(item->>'creadoPor', '')))
   limit 1),
  coalesce(item->>'facturaEstado', 'none'),
  (select provider.id from public.flujo_proveedores provider
   where nullif(trim(coalesce(item->>'proveedor', '')), '') is not null
     and (
       lower(trim(provider.nombre_comercial)) = lower(trim(item->>'proveedor'))
       or lower(trim(provider.razon_social)) = lower(trim(item->>'proveedor'))
       or lower(trim(provider.ruc)) = lower(trim(item->>'proveedor'))
     )
   limit 1),
  coalesce(item->>'proveedor', ''),
  coalesce(item->>'numeroFactura', ''),
  coalesce(nullif(item->>'fotoFacturaPath', ''), nullif(item->>'fotoFactura', ''), ''),
  coalesce(item->>'nombreFotoFactura', ''),
  coalesce(nullif(item->>'fechaCreacion', '')::timestamptz, now()),
  coalesce(nullif(item->>'fechaModificacion', '')::timestamptz, now()),
  coalesce((item->>'activo')::boolean, true),
  nullif(item->>'tarjetaId', ''),
  nullif(item->>'tarjetaDestinoId', '')
from public.flujo_estado state
cross join lateral jsonb_array_elements(coalesce(state.datos->'movimientos', '[]'::jsonb)) as entries(item);

alter table public.flujo_estado rename to flujo_estado_json_backup;
comment on table public.flujo_estado_json_backup is
  'Respaldo de solo referencia del snapshot JSON previo a la normalización; la aplicación ya no lo usa.';

alter table public.flujo_estado_revision enable row level security;
alter table public.flujo_proyectos enable row level security;
alter table public.flujo_proveedores enable row level security;
alter table public.flujo_categorias enable row level security;
alter table public.flujo_tarjetas enable row level security;
alter table public.flujo_movimientos enable row level security;
alter table public.flujo_estado_json_backup enable row level security;

revoke all on public.flujo_estado_revision, public.flujo_proyectos, public.flujo_proveedores,
  public.flujo_categorias, public.flujo_tarjetas, public.flujo_movimientos,
  public.flujo_estado_json_backup from public, anon, authenticated;
grant all on public.flujo_estado_revision, public.flujo_proyectos, public.flujo_proveedores,
  public.flujo_categorias, public.flujo_tarjetas, public.flujo_movimientos
  to service_role;

create or replace function public.flujo_guardar_estado(p_revision bigint, p_datos jsonb)
returns bigint
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  revision_actual bigint;
  nueva_revision bigint;
  item jsonb;
  clave text;
begin
  select revision into revision_actual
  from public.flujo_estado_revision
  where id = 'principal'
  for update;

  if revision_actual is null then
    raise exception 'FLUJO_ESTADO_NO_INICIALIZADO';
  end if;
  if revision_actual <> p_revision then
    raise exception 'FLUJO_REVISION_CONFLICT';
  end if;

  if jsonb_typeof(p_datos) is distinct from 'object'
     or jsonb_typeof(p_datos->'usuarios') is distinct from 'array'
     or jsonb_typeof(p_datos->'proyectos') is distinct from 'array'
     or jsonb_typeof(p_datos->'proveedores') is distinct from 'array'
     or jsonb_typeof(p_datos->'categorias') is distinct from 'array'
     or jsonb_typeof(p_datos->'tarjetas') is distinct from 'array'
     or jsonb_typeof(p_datos->'movimientos') is distinct from 'array' then
    raise exception 'FLUJO_DATOS_INVALIDOS';
  end if;

  for item in select entry from jsonb_array_elements(p_datos->'usuarios') as items(entry)
  loop
    clave := nullif(item->>'contrasena', '');
    if clave is not null then
      insert into public.flujo_credenciales (
        usuario_id, nombre_usuario, clave_hash, rol, activo, actualizado_en
      )
      values (
        item->>'id',
        item->>'nombre',
        extensions.crypt(clave, extensions.gen_salt('bf')),
        item->>'rol',
        coalesce((item->>'activo')::boolean, true),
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
      set nombre_usuario = item->>'nombre',
          rol = item->>'rol',
          activo = coalesce((item->>'activo')::boolean, true),
          actualizado_en = now()
      where usuario_id = item->>'id';

      if not found and coalesce((item->>'activo')::boolean, true) then
        raise exception 'FLUJO_CLAVE_USUARIO_REQUERIDA';
      end if;
    end if;
  end loop;

  for item in select entry from jsonb_array_elements(p_datos->'proyectos') as items(entry)
  loop
    insert into public.flujo_proyectos (
      id, nombre, cliente, activo, finalizado, fecha_limite, fecha_creacion
    )
    values (
      item->>'id',
      item->>'nombre',
      coalesce(item->>'cliente', ''),
      coalesce((item->>'activo')::boolean, true),
      coalesce((item->>'finalizado')::boolean, false),
      nullif(item->>'fechaLimite', '')::date,
      coalesce(nullif(item->>'fechaCreacion', '')::timestamptz, now())
    )
    on conflict (id) do update set
      nombre = excluded.nombre,
      cliente = excluded.cliente,
      activo = excluded.activo,
      finalizado = excluded.finalizado,
      fecha_limite = excluded.fecha_limite,
      fecha_creacion = excluded.fecha_creacion;
  end loop;

  for item in select entry from jsonb_array_elements(p_datos->'proveedores') as items(entry)
  loop
    insert into public.flujo_proveedores (
      id, nombre_comercial, razon_social, ruc, activo, fecha_creacion
    )
    values (
      item->>'id',
      coalesce(item->>'nombreComercial', ''),
      coalesce(item->>'razonSocial', ''),
      coalesce(item->>'ruc', ''),
      coalesce((item->>'activo')::boolean, true),
      coalesce(nullif(item->>'fechaCreacion', '')::timestamptz, now())
    )
    on conflict (id) do update set
      nombre_comercial = excluded.nombre_comercial,
      razon_social = excluded.razon_social,
      ruc = excluded.ruc,
      activo = excluded.activo,
      fecha_creacion = excluded.fecha_creacion;
  end loop;

  for item in select entry from jsonb_array_elements(p_datos->'categorias') as items(entry)
  loop
    insert into public.flujo_categorias (
      id, nombre, tipo, necesita_factura_por_defecto, activo
    )
    values (
      item->>'id',
      item->>'nombre',
      item->>'tipo',
      coalesce((item->>'necesitaFacturaPorDefecto')::boolean, false),
      coalesce((item->>'activo')::boolean, true)
    )
    on conflict (id) do update set
      nombre = excluded.nombre,
      tipo = excluded.tipo,
      necesita_factura_por_defecto = excluded.necesita_factura_por_defecto,
      activo = excluded.activo;
  end loop;

  for item in select entry from jsonb_array_elements(p_datos->'tarjetas') as items(entry)
  loop
    insert into public.flujo_tarjetas (id, usuario_id, nombre, activo)
    values (
      item->>'id',
      item->>'usuarioId',
      item->>'nombre',
      coalesce((item->>'activo')::boolean, true)
    )
    on conflict (id) do update set
      usuario_id = excluded.usuario_id,
      nombre = excluded.nombre,
      activo = excluded.activo;
  end loop;

  for item in select entry from jsonb_array_elements(p_datos->'movimientos') as items(entry)
  loop
    insert into public.flujo_movimientos (
      id, fecha, proyecto_id, proyecto, categoria_id, categoria, monto, tipo,
      descripcion, persona, persona_usuario_id, creado_por, creado_por_usuario_id,
      factura_estado, proveedor_id, proveedor, numero_factura, foto_factura_path,
      nombre_foto_factura, fecha_creacion, fecha_modificacion, activo,
      tarjeta_id, tarjeta_destino_id
    )
    values (
      item->>'id',
      (item->>'fecha')::date,
      (select project.id from public.flujo_proyectos project
       where lower(trim(project.nombre)) = lower(trim(coalesce(item->>'proyecto', '')))
       limit 1),
      coalesce(item->>'proyecto', ''),
      (select category.id from public.flujo_categorias category
       where lower(trim(category.nombre)) = lower(trim(coalesce(item->>'categoria', '')))
         and category.tipo = item->>'tipo'
       limit 1),
      coalesce(item->>'categoria', ''),
      (item->>'monto')::numeric,
      item->>'tipo',
      coalesce(item->>'descripcion', ''),
      coalesce(item->>'persona', ''),
      (select credential.usuario_id from public.flujo_credenciales credential
       where lower(trim(credential.nombre_usuario)) = lower(trim(coalesce(item->>'persona', '')))
       limit 1),
      coalesce(item->>'creadoPor', ''),
      (select credential.usuario_id from public.flujo_credenciales credential
       where lower(trim(credential.nombre_usuario)) = lower(trim(coalesce(item->>'creadoPor', '')))
       limit 1),
      coalesce(item->>'facturaEstado', 'none'),
      (select provider.id from public.flujo_proveedores provider
       where nullif(trim(coalesce(item->>'proveedor', '')), '') is not null
         and (
           lower(trim(provider.nombre_comercial)) = lower(trim(item->>'proveedor'))
           or lower(trim(provider.razon_social)) = lower(trim(item->>'proveedor'))
           or lower(trim(provider.ruc)) = lower(trim(item->>'proveedor'))
         )
       limit 1),
      coalesce(item->>'proveedor', ''),
      coalesce(item->>'numeroFactura', ''),
      coalesce(nullif(item->>'fotoFacturaPath', ''), nullif(item->>'fotoFactura', ''), ''),
      coalesce(item->>'nombreFotoFactura', ''),
      coalesce(nullif(item->>'fechaCreacion', '')::timestamptz, now()),
      coalesce(nullif(item->>'fechaModificacion', '')::timestamptz, now()),
      coalesce((item->>'activo')::boolean, true),
      nullif(item->>'tarjetaId', ''),
      nullif(item->>'tarjetaDestinoId', '')
    )
    on conflict (id) do update set
      fecha = excluded.fecha,
      proyecto_id = excluded.proyecto_id,
      proyecto = excluded.proyecto,
      categoria_id = excluded.categoria_id,
      categoria = excluded.categoria,
      monto = excluded.monto,
      tipo = excluded.tipo,
      descripcion = excluded.descripcion,
      persona = excluded.persona,
      persona_usuario_id = excluded.persona_usuario_id,
      creado_por = excluded.creado_por,
      creado_por_usuario_id = excluded.creado_por_usuario_id,
      factura_estado = excluded.factura_estado,
      proveedor_id = excluded.proveedor_id,
      proveedor = excluded.proveedor,
      numero_factura = excluded.numero_factura,
      foto_factura_path = excluded.foto_factura_path,
      nombre_foto_factura = excluded.nombre_foto_factura,
      fecha_creacion = excluded.fecha_creacion,
      fecha_modificacion = excluded.fecha_modificacion,
      activo = excluded.activo,
      tarjeta_id = excluded.tarjeta_id,
      tarjeta_destino_id = excluded.tarjeta_destino_id;
  end loop;

  delete from public.flujo_proyectos project
  where not exists (
    select 1
    from jsonb_array_elements(p_datos->'proyectos') as candidates(candidate)
    where candidate->>'id' = project.id
  );

  nueva_revision := revision_actual + 1;
  update public.flujo_estado_revision
  set revision = nueva_revision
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

  insert into public.flujo_tarjetas (id, usuario_id, nombre, activo)
  values (nueva_tarjeta_id, nuevo_usuario_id, nombre, true);

  update public.flujo_estado_revision
  set revision = revision + 1
  where id = 'principal';
end;
$$;

revoke all on function public.flujo_crear_gerencia_inicial(text, text) from public, anon, authenticated;

commit;
