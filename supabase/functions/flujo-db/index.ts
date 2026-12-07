import { createClient } from 'npm:@supabase/supabase-js@2';

type AppState = {
  movimientos: Record<string, unknown>[];
  proyectos: unknown[];
  proveedores: unknown[];
  categorias: unknown[];
  trabajadores: string[];
  usuarios: Record<string, unknown>[];
  tarjetas: Record<string, unknown>[];
};

type Actor = { id: string; nombre: string; rol: 'worker' | 'manager' };
type LoadedState = { datos: AppState; revision: number; relacional: boolean };

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const hashToken = async (token: string): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

const emptyState = (): AppState => ({
  movimientos: [],
  proyectos: [],
  proveedores: [],
  categorias: [],
  trabajadores: [],
  usuarios: [],
  tarjetas: [],
});

const cargarFilas = async (tabla: string, columnaOrden = 'id'): Promise<Record<string, unknown>[]> => {
  const filas: Record<string, unknown>[] = [];
  const tamanoPagina = 1000;

  for (let desde = 0; ; desde += tamanoPagina) {
    const { data, error } = await supabase
      .from(tabla)
      .select('*')
      .order(columnaOrden, { ascending: true })
      .range(desde, desde + tamanoPagina - 1);
    if (error) throw new Error('FLUJO_ESTADO_NO_DISPONIBLE');
    const pagina = (data || []) as Record<string, unknown>[];
    filas.push(...pagina);
    if (pagina.length < tamanoPagina) return filas;
  }
};

const cargarEstadoJson = async (): Promise<LoadedState> => {
  const { data, error } = await supabase
    .from('flujo_estado')
    .select('datos, revision')
    .eq('id', 'principal')
    .single();
  if (error) throw new Error('FLUJO_ESTADO_NO_DISPONIBLE');
  return { datos: { ...emptyState(), ...data.datos } as AppState, revision: Number(data.revision), relacional: false };
};

const cargarEstadoRelacional = async (revision: number): Promise<LoadedState> => {
  const [movimientoRows, proyectoRows, proveedorRows, categoriaRows, tarjetaRows, usuarioRows] =
    await Promise.all([
      cargarFilas('flujo_movimientos'),
      cargarFilas('flujo_proyectos'),
      cargarFilas('flujo_proveedores'),
      cargarFilas('flujo_categorias'),
      cargarFilas('flujo_tarjetas'),
      cargarFilas('flujo_credenciales', 'usuario_id'),
    ]);

  const datos: AppState = {
    ...emptyState(),
    movimientos: movimientoRows.map((row) => ({
      id: row.id,
      fecha: row.fecha,
      proyecto: row.proyecto,
      categoria: row.categoria,
      monto: Number(row.monto),
      tipo: row.tipo,
      descripcion: row.descripcion,
      persona: row.persona,
      creadoPor: row.creado_por,
      facturaEstado: row.factura_estado,
      proveedor: row.proveedor,
      numeroFactura: row.numero_factura,
      fotoFactura: row.foto_factura_path,
      fotoFacturaPath: row.foto_factura_path,
      nombreFotoFactura: row.nombre_foto_factura,
      fechaCreacion: row.fecha_creacion,
      fechaModificacion: row.fecha_modificacion,
      activo: row.activo,
      tarjetaId: row.tarjeta_id,
      tarjetaDestinoId: row.tarjeta_destino_id,
    })),
    proyectos: proyectoRows.map((row) => ({
      id: row.id,
      nombre: row.nombre,
      cliente: row.cliente,
      activo: row.activo,
      finalizado: row.finalizado,
      fechaInicio: row.fecha_inicio || '',
      fechaLimite: row.fecha_limite || '',
      fechaCreacion: row.fecha_creacion,
    })),
    proveedores: proveedorRows.map((row) => ({
      id: row.id,
      nombreComercial: row.nombre_comercial,
      razonSocial: row.razon_social,
      ruc: row.ruc,
      activo: row.activo,
      fechaCreacion: row.fecha_creacion,
    })),
    categorias: categoriaRows.map((row) => ({
      id: row.id,
      nombre: row.nombre,
      tipo: row.tipo,
      necesitaFacturaPorDefecto: row.necesita_factura_por_defecto,
      activo: row.activo,
    })),
    tarjetas: tarjetaRows.map((row) => ({
      id: row.id,
      usuarioId: row.usuario_id,
      nombre: row.nombre,
      activo: row.activo,
    })),
    usuarios: usuarioRows.map((row) => ({
      id: row.usuario_id,
      nombre: row.nombre_usuario,
      rol: row.rol,
      activo: row.activo,
    })),
    trabajadores: usuarioRows
      .filter((row) => row.activo)
      .map((row) => String(row.nombre_usuario)),
  };

  return { datos, revision, relacional: true };
};

const cargarEstado = async (): Promise<LoadedState> => {
  const { data: revisionRow, error } = await supabase
    .from('flujo_estado_revision')
    .select('revision')
    .eq('id', 'principal')
    .maybeSingle();

  if (error) {
    if (error.code === '42P01' || error.code === 'PGRST205') return cargarEstadoJson();
    throw new Error('FLUJO_ESTADO_NO_DISPONIBLE');
  }
  if (!revisionRow) throw new Error('FLUJO_ESTADO_NO_DISPONIBLE');

  return cargarEstadoRelacional(Number(revisionRow.revision));
};

const autenticar = async (request: Request): Promise<Actor> => {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new Error('SESION_REQUERIDA');
  const { data: session, error: sessionError } = await supabase
    .from('flujo_sesiones')
    .select('usuario_id, expira_en')
    .eq('token_hash', await hashToken(token))
    .maybeSingle();
  if (sessionError || !session || Date.parse(session.expira_en) <= Date.now()) {
    throw new Error('SESION_INVALIDA');
  }
  const { data: credential, error: credentialError } = await supabase
    .from('flujo_credenciales')
    .select('usuario_id, nombre_usuario, rol, activo')
    .eq('usuario_id', session.usuario_id)
    .maybeSingle();
  if (credentialError || !credential?.activo) throw new Error('SESION_INVALIDA');
  return { id: credential.usuario_id, nombre: credential.nombre_usuario, rol: credential.rol };
};

const visibleState = async (state: AppState, actor: Actor): Promise<AppState> => {
  const tarjetasPropias = state.tarjetas.filter((tarjeta) => tarjeta.usuarioId === actor.id);
  const idsTarjetas = new Set(tarjetasPropias.map((tarjeta) => tarjeta.id));
  const movimientos = actor.rol === 'manager'
    ? state.movimientos
    : state.movimientos.filter((item) =>
        item.persona === actor.nombre ||
        (item.tipo === 'transfer' && idsTarjetas.has(item.tarjetaDestinoId))
      );
  const usuarios = actor.rol === 'manager'
    ? state.usuarios
    : state.usuarios.filter((usuario) => usuario.id === actor.id);

  const datos: AppState = {
    ...state,
    movimientos: movimientos.map((item) => ({ ...item })),
    usuarios: usuarios.map(({ contrasena: _contrasena, ...usuario }) => usuario),
    tarjetas: actor.rol === 'manager' ? state.tarjetas : tarjetasPropias,
    trabajadores: actor.rol === 'manager' ? state.trabajadores : [actor.nombre],
  };
  await Promise.all(datos.movimientos.map(async (movimiento) => {
    const ruta = String(movimiento.fotoFacturaPath || movimiento.fotoFactura || '');
    if (!ruta.startsWith('facturas/')) return;
    const { data, error } = await supabase.storage.from('facturas').createSignedUrl(ruta, 3600);
    if (error || !data?.signedUrl) throw new Error('IMAGEN_NO_DISPONIBLE');
    movimiento.fotoFacturaPath = ruta;
    movimiento.fotoFactura = data.signedUrl;
  }));
  return datos;
};

const mismoJson = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const fusionarEstadoTrabajador = (actual: AppState, candidato: AppState, actor: Actor): AppState => {
  const tarjetasPropias = actual.tarjetas.filter((tarjeta) => tarjeta.usuarioId === actor.id);
  const idsTarjetasPropias = new Set(tarjetasPropias.map((tarjeta) => tarjeta.id));
  const usuarioActual = actual.usuarios.find((usuario) => usuario.id === actor.id);
  const usuarioCandidato = candidato.usuarios.find((usuario) => usuario.id === actor.id);
  if (!usuarioActual || !usuarioCandidato || !mismoJson(
    { ...usuarioCandidato, contrasena: undefined },
    { ...usuarioActual, contrasena: undefined },
  )) throw new Error('CAMBIO_NO_AUTORIZADO');
  if (!mismoJson(candidato.proyectos, actual.proyectos) ||
      !mismoJson(candidato.categorias, actual.categorias) ||
      !mismoJson(candidato.tarjetas, tarjetasPropias) ||
      !mismoJson(candidato.trabajadores, [actor.nombre])) {
    throw new Error('CAMBIO_NO_AUTORIZADO');
  }

  const proveedoresActuales = new Map(actual.proveedores.map((item) => [String((item as Record<string, unknown>).id), item]));
  for (const proveedor of candidato.proveedores as Record<string, unknown>[]) {
    const existente = proveedoresActuales.get(String(proveedor.id));
    if (existente && !mismoJson(proveedor, existente)) throw new Error('CAMBIO_NO_AUTORIZADO');
  }
  const proveedoresNuevos = (candidato.proveedores as Record<string, unknown>[])
    .filter((proveedor) => !proveedoresActuales.has(String(proveedor.id)));

  const movimientosActuales = new Map(actual.movimientos.map((item) => [String(item.id), item]));
  const movimientosActualizados = new Map<string, Record<string, unknown>>();
  for (const movimiento of candidato.movimientos) {
    const id = String(movimiento.id);
    const existente = movimientosActuales.get(id);
    const esTransferencia = movimiento.tipo === 'transfer';
    const propio = movimiento.persona === actor.nombre &&
      (!esTransferencia || idsTarjetasPropias.has(movimiento.tarjetaId));
    const transferenciaEntrante = esTransferencia && idsTarjetasPropias.has(movimiento.tarjetaDestinoId);
    if (!propio && !transferenciaEntrante) throw new Error('CAMBIO_NO_AUTORIZADO');
    if (existente && (transferenciaEntrante || existente.persona !== actor.nombre || existente.tipo === 'transfer')) {
      if (!mismoJson(movimiento, existente)) throw new Error('CAMBIO_NO_AUTORIZADO');
    }
    if (!existente && (!propio || !movimiento.creadoPor || movimiento.creadoPor !== actor.nombre)) {
      throw new Error('CAMBIO_NO_AUTORIZADO');
    }
    movimientosActualizados.set(id, movimiento);
  }

  const movimientos = actual.movimientos.map((movimiento) =>
    movimientosActualizados.get(String(movimiento.id)) || movimiento
  );
  const idsExistentes = new Set(movimientos.map((movimiento) => String(movimiento.id)));
  movimientosActualizados.forEach((movimiento, id) => {
    if (!idsExistentes.has(id)) movimientos.push(movimiento);
  });
  return {
    ...actual,
    movimientos,
    proveedores: [...actual.proveedores, ...proveedoresNuevos],
  };
};

const convertirImagenes = async (
  state: AppState,
  actual: AppState,
): Promise<{ datos: AppState; subidas: string[]; borrar: string[] }> => {
  const existentes = new Map(actual.movimientos.map((item) => [String(item.id), item]));
  const subidas: string[] = [];
  const borrar = new Set<string>();

  for (const movimiento of state.movimientos) {
    const id = String(movimiento.id);
    const previo = existentes.get(id);
    const valor = String(movimiento.fotoFactura || '');
    const rutaPrevia = String(previo?.fotoFacturaPath || previo?.fotoFactura || '');
    if (valor.startsWith('data:image/')) {
      const separador = valor.indexOf(',');
      const metadata = valor.slice(0, separador);
      const mime = metadata.match(/^data:(image\/jpeg);base64$/)?.[1];
      if (!mime || separador < 0) throw new Error('FORMATO_IMAGEN_INVALIDO');
      const bytes = Uint8Array.from(atob(valor.slice(separador + 1)), (character) => character.charCodeAt(0));
      if (bytes.byteLength > 10 * 1024 * 1024) throw new Error('IMAGEN_DEMASIADO_GRANDE');
      const extension = mime.split('/')[1].replace('jpeg', 'jpg');
      const path = `facturas/${id}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage.from('facturas').upload(path, bytes, {
        contentType: mime,
        upsert: false,
      });
      if (error) throw new Error('NO_SE_PUDO_GUARDAR_IMAGEN');
      subidas.push(path);
      movimiento.fotoFactura = path;
      movimiento.fotoFacturaPath = path;
      if (rutaPrevia.startsWith('facturas/')) borrar.add(rutaPrevia);
    } else if (valor.startsWith('http')) {
      if (!rutaPrevia.startsWith('facturas/')) throw new Error('RUTA_IMAGEN_INVALIDA');
      movimiento.fotoFactura = rutaPrevia;
      movimiento.fotoFacturaPath = rutaPrevia;
    } else if (valor.startsWith('facturas/')) {
      movimiento.fotoFacturaPath = valor;
    } else {
      movimiento.fotoFactura = '';
      movimiento.fotoFacturaPath = '';
      if (rutaPrevia.startsWith('facturas/')) borrar.add(rutaPrevia);
    }
  }
  return { datos: state, subidas, borrar: [...borrar] };
};

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'METODO_NO_PERMITIDO' }, 405);

  try {
    const body = await request.json();
    const action = String(body.action || '');

    if (action === 'login') {
      const nombre = String(body.nombre || '').trim();
      const clave = String(body.clave || '');
      if (!nombre || !clave) return json({ error: 'CREDENCIALES_INVALIDAS' }, 400);
      const { data: coincidencias, error } = await supabase.rpc('flujo_verificar_credenciales', {
        p_nombre: nombre,
        p_clave: clave,
      });
      if (error) throw new Error('ERROR_AUTENTICANDO_USUARIO');
      const usuario = coincidencias?.[0];
      if (!usuario) return json({ error: 'CREDENCIALES_INVALIDAS' }, 401);

      const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
      const token = Array.from(tokenBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
      const expira = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const { error: sessionError } = await supabase.from('flujo_sesiones').insert({
        token_hash: await hashToken(token),
        usuario_id: usuario.usuario_id,
        expira_en: expira,
      });
      if (sessionError) throw new Error('ERROR_CREANDO_SESION');
      return json({
        token,
        usuario: { id: usuario.usuario_id, nombre: usuario.nombre_usuario, rol: usuario.rol, activo: true },
      });
    }

    if (action === 'logout') {
      const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
      if (token) await supabase.from('flujo_sesiones').delete().eq('token_hash', await hashToken(token));
      return json({ ok: true });
    }

    const actor = await autenticar(request);
    if (action === 'session') {
      return json({
        usuario: { id: actor.id, nombre: actor.nombre, rol: actor.rol, activo: true },
      });
    }
    if (action === 'changePassword') {
      const usuarioId = String(body.usuarioId || '');
      const contrasena = String(body.contrasena || '');
      if (usuarioId !== actor.id) throw new Error('CAMBIO_NO_AUTORIZADO');
      if (!contrasena.trim()) throw new Error('FLUJO_CLAVE_REQUERIDA');
      const { error } = await supabase.rpc('flujo_actualizar_clave', {
        p_usuario_id: usuarioId,
        p_clave: contrasena,
      });
      if (error) throw new Error('NO_SE_PUDO_ACTUALIZAR_CLAVE');
      return json({ ok: true });
    }

    if (action === 'load') {
      const { datos, revision } = await cargarEstado();
      return json({ datos: await visibleState(datos, actor), revision });
    }
    if (action === 'save') {
      const { datos: actual, revision: revisionActual, relacional } = await cargarEstado();
      const revision = Number(body.revision);
      if (!Number.isSafeInteger(revision) || revision !== revisionActual) {
        return json({ error: 'FLUJO_REVISION_CONFLICT', message: 'La información cambió en otra sesión. Recarga e inténtalo de nuevo.' }, 409);
      }

      const candidato = { ...emptyState(), ...body.datos } as AppState;
      const fusionado = actor.rol === 'manager'
        ? candidato
        : fusionarEstadoTrabajador(actual, candidato, actor);
      const { datos, subidas, borrar } = await convertirImagenes(fusionado, actual);
      const { data: nuevaRevision, error } = await supabase.rpc(
        relacional ? 'flujo_guardar_estado_con_fechas' : 'flujo_guardar_estado',
        {
          p_revision: revision,
          p_datos: datos,
        },
      );
      if (error) {
        if (subidas.length) await supabase.storage.from('facturas').remove(subidas);
        const codigo = error.message.includes('FLUJO_REVISION_CONFLICT') ? 'FLUJO_REVISION_CONFLICT' : 'NO_SE_PUDO_GUARDAR';
        return json({ error: codigo, message: error.message }, codigo === 'FLUJO_REVISION_CONFLICT' ? 409 : 400);
      }
      const rutasActivas = new Set(datos.movimientos.map((item) => String(item.fotoFacturaPath || item.fotoFactura || '')));
      const paraBorrar = borrar.filter((ruta) => !rutasActivas.has(ruta));
      if (paraBorrar.length) await supabase.storage.from('facturas').remove(paraBorrar);
      return json({ revision: Number(nuevaRevision) });
    }
    return json({ error: 'ACCION_NO_RECONOCIDA' }, 400);
  } catch (error) {
    const codigo = error instanceof Error ? error.message : 'ERROR_INTERNO';
    const status = ['SESION_REQUERIDA', 'SESION_INVALIDA', 'CREDENCIALES_INVALIDAS'].includes(codigo) ? 401 : 400;
    return json({ error: codigo }, status);
  }
});
