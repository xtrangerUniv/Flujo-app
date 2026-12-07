import {
  hayTokenSesion,
  llamarFuncionSupabase,
  limpiarTokenSesion,
  limpiarUsuarioSesion,
  obtenerTokenSesion,
  obtenerUsuarioSesion,
  guardarUsuarioSesion,
  establecerTokenSesion,
} from './supabaseGateway';

export type TipoMovimiento = 'expense' | 'income' | 'transfer';
export type EstadoDocumento = 'none' | 'done';

export interface UsuarioDB {
  id: string;
  nombre: string;
  contrasena?: string;
  rol: 'worker' | 'manager';
  activo: boolean;
}

export interface TarjetaDB {
  id: string;
  usuarioId: string;
  nombre: string;
  activo: boolean;
}

export interface ProyectoDB {
  id: string;
  nombre: string;
  cliente: string;
  activo: boolean;
  finalizado: boolean;
  fechaInicio?: string;
  fechaLimite?: string;
  fechaCreacion?: string;
}

export interface ProveedorDB {
  id: string;
  nombreComercial: string;
  razonSocial?: string;
  ruc?: string;
  activo: boolean;
  fechaCreacion?: string;
}

export interface CategoriaDB {
  id: string;
  nombre: string;
  tipo: TipoMovimiento;
  necesitaFacturaPorDefecto: boolean;
  activo: boolean;
}

export interface MovimientoDB {
  id: string;
  fecha: string; // YYYY-MM-DD
  proyecto: string;
  categoria: string;
  monto: number;
  tipo: TipoMovimiento;
  descripcion: string;
  persona: string; // Trabajador responsable o destinatario del depósito
  creadoPor: string;
  facturaEstado: EstadoDocumento;
  proveedor: string;
  numeroFactura: string;
  fotoFactura: string;
  nombreFotoFactura: string;
  fechaCreacion: string;
  fechaModificacion: string;
  activo: boolean; // Borrado lógico
  tarjetaId?: string;
  tarjetaDestinoId?: string;
  fotoFacturaPath?: string;
}

export interface BaseDatosEsquema {
  movimientos: MovimientoDB[];
  proyectos: ProyectoDB[];
  proveedores: ProveedorDB[];
  categorias: CategoriaDB[];
  trabajadores: string[];
  usuarios: UsuarioDB[];
  tarjetas: TarjetaDB[];
}

export interface EntradaProyectoImportada {
  nombre: string;
  cliente: string;
  finalizado: boolean;
  fechaInicio: string;
  fechaLimite: string;
}

export interface EntradaProveedorImportado {
  nombreComercial: string;
  razonSocial: string;
  ruc: string;
}

// Serializa operaciones locales; la revisión de Supabase protege frente a otras sesiones.
let colaPromesas: Promise<unknown> = Promise.resolve();

function ejecutarEnCola<T>(operacion: () => Promise<T> | T): Promise<T> {
  const siguiente = colaPromesas.then(() => operacion());
  colaPromesas = siguiente.catch(() => {});
  return siguiente;
}

const fechaIsoValida = (valor: string): boolean => {
  const coincidencia = valor.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!coincidencia) return false;
  const [, anio, mes, dia] = coincidencia;
  const fecha = new Date(Date.UTC(Number(anio), Number(mes) - 1, Number(dia)));
  return fecha.getUTCFullYear() === Number(anio) &&
    fecha.getUTCMonth() === Number(mes) - 1 &&
    fecha.getUTCDate() === Number(dia);
};

let revisionActual: number | null = null;

async function leerAlmacenamiento(): Promise<BaseDatosEsquema> {
  const respuesta = await llamarFuncionSupabase<{ datos: BaseDatosEsquema; revision: number }>('load');
  revisionActual = respuesta.revision;
  return respuesta.datos;
}

async function escribirAlmacenamiento(datos: BaseDatosEsquema): Promise<void> {
  if (revisionActual === null) throw new Error('REVISION_BD_NO_DISPONIBLE');
  const respuesta = await llamarFuncionSupabase<{ revision: number }>('save', {
    revision: revisionActual,
    datos,
  });
  revisionActual = respuesta.revision;
}

export const dbIniciarSesion = async (nombre: string, contrasena: string): Promise<UsuarioDB> => {
  const respuesta = await llamarFuncionSupabase<{ token: string; usuario: UsuarioDB }>(
    'login',
    { nombre, clave: contrasena },
    false,
  );
  establecerTokenSesion(respuesta.token);
  return respuesta.usuario;
};

export const dbRestaurarSesion = async (): Promise<UsuarioDB | null> => {
  if (!hayTokenSesion()) {
    limpiarUsuarioSesion();
    return null;
  }
  const usuarioGuardado = obtenerUsuarioSesion();
  if (usuarioGuardado) return usuarioGuardado;

  try {
    const respuesta = await llamarFuncionSupabase<{ usuario: UsuarioDB }>('session');
    guardarUsuarioSesion(respuesta.usuario);
    return respuesta.usuario;
  } catch (error) {
    if (
      error instanceof Error &&
      ['SESION_INVALIDA', 'SESION_REQUERIDA', 'ACCION_NO_RECONOCIDA'].includes(error.message)
    ) {
      limpiarTokenSesion();
      limpiarUsuarioSesion();
      return null;
    }
    throw error;
  }
};

export const dbCerrarSesion = async (): Promise<void> => {
  const token = obtenerTokenSesion();
  limpiarTokenSesion();
  limpiarUsuarioSesion();
  if (!token) return;
  try {
    await llamarFuncionSupabase('logout', {}, true, token);
  } finally {
    limpiarTokenSesion();
    limpiarUsuarioSesion();
  }
};

// ==========================================
// API PÚBLICA DE LA CAPA BD
// (Único punto de contacto con la persistencia remota)
// ==========================================

export const dbObtenerSnapshot = async (): Promise<BaseDatosEsquema> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    return {
      movimientos: bd.movimientos.filter((m) => m.activo),
      proyectos: [...bd.proyectos],
      proveedores: bd.proveedores.filter((p) => p.activo),
      categorias: bd.categorias.filter((c) => c.activo),
      trabajadores: bd.usuarios.filter((u) => u.activo).map((u) => u.nombre),
      usuarios: bd.usuarios.filter((u) => u.activo),
      tarjetas: [...bd.tarjetas],
    };
  });
};

export const dbGuardarMovimiento = async (
  movimiento: Omit<MovimientoDB, 'id' | 'fechaCreacion' | 'fechaModificacion' | 'activo'> & { id?: string }
): Promise<MovimientoDB> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const ahora = new Date().toISOString();

    // Si se ingresó un proveedor nuevo que no existe en catálogo, lo registramos automáticamente
    const nombreProv = movimiento.proveedor.trim().toLocaleLowerCase('es-EC');
    if (nombreProv && !bd.proveedores.some((proveedor) =>
      [proveedor.nombreComercial, proveedor.razonSocial, proveedor.ruc]
        .some((dato) => dato?.trim().toLocaleLowerCase('es-EC') === nombreProv)
    )) {
      bd.proveedores.push({
        id: `PRV-${crypto.randomUUID()}`,
        nombreComercial: movimiento.proveedor.trim(),
        activo: true,
        fechaCreacion: ahora,
      });
    }

    if (movimiento.id) {
      const idx = bd.movimientos.findIndex((m) => m.id === movimiento.id);
      if (idx === -1) {
        throw new Error('MOVIMIENTO_NO_ENCONTRADO');
      }
      const actualizado: MovimientoDB = {
        ...bd.movimientos[idx],
        ...movimiento,
        id: movimiento.id,
        fechaModificacion: ahora,
        activo: true,
      };
      bd.movimientos[idx] = actualizado;
      await escribirAlmacenamiento(bd);
      return actualizado;
    } else {
      const nuevo: MovimientoDB = {
        ...movimiento,
        id: `SK-${crypto.randomUUID()}`,
        fechaCreacion: ahora,
        fechaModificacion: ahora,
        activo: true,
      };
      bd.movimientos.unshift(nuevo);
      await escribirAlmacenamiento(bd);
      return nuevo;
    }
  });
};

// Borrado lógico (nunca destruye la fila física para evitar corrupción de índices)
export const dbEliminarMovimientoLogico = async (id: string): Promise<void> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const idx = bd.movimientos.findIndex((m) => m.id === id);
    if (idx !== -1) {
      bd.movimientos[idx].activo = false;
      bd.movimientos[idx].fechaModificacion = new Date().toISOString();
      await escribirAlmacenamiento(bd);
    }
  });
};

export const dbGuardarProyecto = async (entrada: {
  id?: string;
  nombre: string;
  cliente: string;
  finalizado: boolean;
  fechaInicio: string;
  fechaLimite: string;
}): Promise<ProyectoDB> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const nombre = entrada.nombre.trim();
    const cliente = entrada.cliente.trim();
    if (!nombre || !cliente) throw new Error('PROYECTO_DATOS_REQUERIDOS');
    if (bd.proyectos.some((proyecto) => proyecto.id !== entrada.id && proyecto.nombre.toLowerCase() === nombre.toLowerCase())) {
      throw new Error('PROYECTO_NOMBRE_DUPLICADO');
    }
    const existente = entrada.id ? bd.proyectos.find((proyecto) => proyecto.id === entrada.id) : undefined;
    if (entrada.id && !existente) throw new Error('PROYECTO_NO_ENCONTRADO');
    const fechaLimite = entrada.fechaLimite.trim();
    if (fechaLimite && !fechaIsoValida(fechaLimite)) throw new Error('FECHA_LIMITE_INVALIDA');
    const fechaInicio = entrada.fechaInicio.trim();
    if (fechaInicio && !fechaIsoValida(fechaInicio)) throw new Error('FECHA_INICIO_INVALIDA');
    const proyecto: ProyectoDB = {
      id: existente?.id || `PRJ-${crypto.randomUUID()}`,
      nombre,
      cliente,
      activo: true,
      finalizado: entrada.finalizado,
      fechaInicio,
      fechaLimite,
      fechaCreacion: existente?.fechaCreacion || new Date().toISOString(),
    };
    if (existente) Object.assign(existente, proyecto);
    else bd.proyectos.unshift(proyecto);
    await escribirAlmacenamiento(bd);
    return proyecto;
  });
};

export const dbImportarProyectos = async (
  entradas: EntradaProyectoImportada[],
): Promise<{ creados: number; duplicados: number }> => ejecutarEnCola(async () => {
  const bd = await leerAlmacenamiento();
  const nombres = new Set(bd.proyectos.map((proyecto) => proyecto.nombre.trim().toLocaleLowerCase('es-EC')));
  const ahora = new Date().toISOString();
  const nuevos: ProyectoDB[] = [];
  let duplicados = 0;
  for (const entrada of entradas) {
    const nombre = entrada.nombre.trim();
    const cliente = entrada.cliente.trim();
    if (!nombre || !cliente) throw new Error('PROYECTO_DATOS_REQUERIDOS');
    if (entrada.fechaInicio && !fechaIsoValida(entrada.fechaInicio)) throw new Error('FECHA_INICIO_INVALIDA');
    if (entrada.fechaLimite && !fechaIsoValida(entrada.fechaLimite)) throw new Error('FECHA_LIMITE_INVALIDA');
    const clave = nombre.toLocaleLowerCase('es-EC');
    if (nombres.has(clave)) {
      duplicados += 1;
      continue;
    }
    nombres.add(clave);
    nuevos.push({
      id: `PRJ-${crypto.randomUUID()}`,
      nombre,
      cliente,
      activo: true,
      finalizado: entrada.finalizado,
      fechaInicio: entrada.fechaInicio,
      fechaLimite: entrada.fechaLimite,
      fechaCreacion: ahora,
    });
  }
  if (nuevos.length) {
    bd.proyectos.unshift(...nuevos);
    await escribirAlmacenamiento(bd);
  }
  return { creados: nuevos.length, duplicados };
});

export const dbEliminarProyecto = async (id: string): Promise<void> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const proyecto = bd.proyectos.find((item) => item.id === id);
    if (!proyecto) throw new Error('PROYECTO_NO_ENCONTRADO');
    const tieneMovimientos = bd.movimientos.some((movimiento) => movimiento.proyecto === proyecto.nombre);
    if (tieneMovimientos) throw new Error('PROYECTO_TIENE_MOVIMIENTOS');
    bd.proyectos = bd.proyectos.filter((item) => item.id !== id);
    await escribirAlmacenamiento(bd);
  });
};

export const dbCrearTransferencia = async (entrada: {
  fecha: string;
  monto: number;
  tarjetaOrigenId: string;
  tarjetaDestinoId: string;
}): Promise<MovimientoDB> => {
  return ejecutarEnCola(async () => {
    if (!Number.isFinite(entrada.monto) || entrada.monto <= 0) {
      throw new Error('MONTO_INVALIDO');
    }
    const bd = await leerAlmacenamiento();
    const origen = bd.tarjetas.find((tarjeta) => tarjeta.id === entrada.tarjetaOrigenId && tarjeta.activo);
    const destino = bd.tarjetas.find((tarjeta) => tarjeta.id === entrada.tarjetaDestinoId && tarjeta.activo);
    if (!origen || !destino || origen.id === destino.id) {
      throw new Error('TARJETA_TRANSFERENCIA_INVALIDA');
    }

    const ahora = new Date().toISOString();
    const usuarioOrigen = bd.usuarios.find((usuario) => usuario.id === origen.usuarioId);
    const transferencia: MovimientoDB = {
      id: `TR-${crypto.randomUUID()}`,
      fecha: entrada.fecha,
      proyecto: '',
      categoria: 'Transferencia',
      monto: entrada.monto,
      tipo: 'transfer',
      descripcion: `${origen.nombre} → ${destino.nombre}`,
      persona: usuarioOrigen?.nombre || '',
      creadoPor: usuarioOrigen?.nombre || '',
      facturaEstado: 'none',
      proveedor: '',
      numeroFactura: '',
      fotoFactura: '',
      nombreFotoFactura: '',
      fechaCreacion: ahora,
      fechaModificacion: ahora,
      activo: true,
      tarjetaId: origen.id,
      tarjetaDestinoId: destino.id,
    };
    bd.movimientos.unshift(transferencia);
    await escribirAlmacenamiento(bd);
    return transferencia;
  });
};

export const dbCrearUsuario = async (entrada: {
  nombre: string;
  rol: UsuarioDB['rol'];
  tarjetas: string[];
}): Promise<void> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const nombre = entrada.nombre.trim();
    if (!nombre || bd.usuarios.some((usuario) => usuario.nombre.toLowerCase() === nombre.toLowerCase())) {
      throw new Error('USUARIO_INVALIDO');
    }
    const nombresTarjetas = entrada.tarjetas.map((tarjeta) => tarjeta.trim()).filter(Boolean);
    const nombresUnicos = new Set(nombresTarjetas.map((tarjeta) => tarjeta.toLowerCase()));
    if (nombresUnicos.size !== nombresTarjetas.length || nombresTarjetas.some((tarjeta) => bd.tarjetas.some((existente) => existente.activo && existente.nombre.toLowerCase() === tarjeta.toLowerCase()))) {
      throw new Error('TARJETA_NOMBRE_DUPLICADO');
    }
    const usuarioId = `USR-${crypto.randomUUID()}`;
    bd.usuarios.push({ id: usuarioId, nombre, contrasena: nombre, rol: entrada.rol, activo: true });
    (nombresTarjetas.length ? nombresTarjetas : [nombre]).forEach((nombreTarjeta) => {
      bd.tarjetas.push({
        id: `CARD-${crypto.randomUUID()}`,
        usuarioId,
        nombre: nombreTarjeta,
        activo: true,
      });
    });
    bd.trabajadores.push(nombre);
    await escribirAlmacenamiento(bd);
  });
};

export const dbGuardarUsuario = async (entrada: {
  id: string;
  nombre: string;
  rol: UsuarioDB['rol'];
  tarjetas: { id?: string; nombre: string }[];
}): Promise<void> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const usuario = bd.usuarios.find((item) => item.id === entrada.id && item.activo);
    const nombre = entrada.nombre.trim();
    if (!usuario) throw new Error('USUARIO_NO_ENCONTRADO');
    if (!nombre) throw new Error('NOMBRE_USUARIO_REQUERIDO');
    if (bd.usuarios.some((item) => item.activo && item.id !== usuario.id && item.nombre.toLowerCase() === nombre.toLowerCase())) {
      throw new Error('USUARIO_INVALIDO');
    }

    const tarjetasPropias = bd.tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuario.id);
    const idsPropios = new Set(tarjetasPropias.map((tarjeta) => tarjeta.id));
    const nombres = entrada.tarjetas.map((tarjeta) => tarjeta.nombre.trim());
    const nombresUnicos = new Set(nombres.filter(Boolean).map((tarjeta) => tarjeta.toLowerCase()));
    if (nombres.some((tarjeta) => !tarjeta) || nombresUnicos.size !== nombres.length || nombres.some((tarjeta) => bd.tarjetas.some((existente) => existente.activo && !idsPropios.has(existente.id) && existente.nombre.toLowerCase() === tarjeta.toLowerCase()))) {
      throw new Error(nombres.some((tarjeta) => !tarjeta) ? 'NOMBRE_TARJETA_REQUERIDO' : 'TARJETA_NOMBRE_DUPLICADO');
    }

    const tarjetasEnFormulario = new Set(entrada.tarjetas.flatMap((tarjeta) => tarjeta.id ? [tarjeta.id] : []));
    tarjetasPropias.forEach((tarjeta) => {
      tarjeta.activo = tarjetasEnFormulario.has(tarjeta.id);
    });
    entrada.tarjetas.forEach((tarjetaEntrada) => {
      if (tarjetaEntrada.id) {
        const tarjeta = tarjetasPropias.find((item) => item.id === tarjetaEntrada.id);
        if (!tarjeta) throw new Error('TARJETA_NO_ENCONTRADA');
        tarjeta.nombre = tarjetaEntrada.nombre.trim();
        tarjeta.activo = true;
      } else {
        bd.tarjetas.push({ id: `CARD-${crypto.randomUUID()}`, usuarioId: usuario.id, nombre: tarjetaEntrada.nombre.trim(), activo: true });
      }
    });
    usuario.nombre = nombre;
    usuario.rol = entrada.rol;
    await escribirAlmacenamiento(bd);
  });
};

export const dbEliminarUsuario = async (usuarioId: string): Promise<void> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const usuario = bd.usuarios.find((item) => item.id === usuarioId && item.activo);
    if (!usuario) throw new Error('USUARIO_NO_ENCONTRADO');
    if (usuario.rol === 'manager' && bd.usuarios.filter((item) => item.activo && item.rol === 'manager').length === 1) {
      throw new Error('ULTIMA_GERENCIA');
    }
    usuario.activo = false;
    bd.tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioId).forEach((tarjeta) => { tarjeta.activo = false; });
    await escribirAlmacenamiento(bd);
  });
};

export const dbCambiarContrasena = async (usuarioId: string, contrasena: string): Promise<void> => {
  await llamarFuncionSupabase('changePassword', { usuarioId, contrasena });
};

export const dbGuardarTarjeta = async (entrada: {
  id?: string;
  usuarioId: string;
  nombre: string;
  activo: boolean;
}): Promise<void> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const nombre = entrada.nombre.trim();
    if (entrada.id) {
      const tarjeta = bd.tarjetas.find((item) => item.id === entrada.id);
      if (!tarjeta) throw new Error('TARJETA_NO_ENCONTRADA');
      if (entrada.activo && !nombre) throw new Error('NOMBRE_TARJETA_REQUERIDO');
      if (entrada.activo && bd.tarjetas.some((item) => item.id !== entrada.id && item.activo && item.nombre.toLowerCase() === nombre.toLowerCase())) {
        throw new Error('TARJETA_NOMBRE_DUPLICADO');
      }
      tarjeta.nombre = nombre || tarjeta.nombre;
      tarjeta.activo = entrada.activo;
    } else {
      if (!nombre) throw new Error('NOMBRE_TARJETA_REQUERIDO');
      if (!bd.usuarios.some((item) => item.id === entrada.usuarioId && item.activo)) throw new Error('USUARIO_NO_ENCONTRADO');
      if (bd.tarjetas.some((item) => item.activo && item.nombre.toLowerCase() === nombre.toLowerCase())) throw new Error('TARJETA_NOMBRE_DUPLICADO');
      bd.tarjetas.push({ id: `CARD-${crypto.randomUUID()}`, usuarioId: entrada.usuarioId, nombre, activo: true });
    }
    await escribirAlmacenamiento(bd);
  });
};

export const dbGuardarProveedor = async (entrada: {
  id?: string;
  nombreComercial: string;
  razonSocial: string;
  ruc: string;
}): Promise<ProveedorDB> => {
  return ejecutarEnCola(async () => {
    const bd = await leerAlmacenamiento();
    const valores = [entrada.nombreComercial, entrada.razonSocial, entrada.ruc]
      .map((valor) => valor.trim());
    if (!valores.some(Boolean)) throw new Error('PROVEEDOR_DATOS_REQUERIDOS');
    const claves = valores.filter(Boolean).map((valor) => valor.toLocaleLowerCase('es-EC'));
    const coincidentes = bd.proveedores.filter((proveedor) =>
      [proveedor.nombreComercial, proveedor.razonSocial, proveedor.ruc]
        .some((valor) => valor && claves.includes(valor.trim().toLocaleLowerCase('es-EC')))
    );
    if (!entrada.id && coincidentes.length > 1) {
      throw new Error('PROVEEDOR_DUPLICADO_AMBIGUO');
    }
    const existente = entrada.id
      ? bd.proveedores.find((proveedor) => proveedor.id === entrada.id)
      : coincidentes[0];
    if (entrada.id && !existente) throw new Error('PROVEEDOR_NO_ENCONTRADO');
    if (existente) {
      Object.assign(existente, {
        nombreComercial: entrada.nombreComercial.trim(),
        razonSocial: entrada.razonSocial.trim(),
        ruc: entrada.ruc.trim(),
        activo: true,
      });
      await escribirAlmacenamiento(bd);
      return existente;
    }
    const nuevo: ProveedorDB = {
      id: `PRV-${crypto.randomUUID()}`,
      nombreComercial: entrada.nombreComercial.trim(),
      razonSocial: entrada.razonSocial.trim(),
      ruc: entrada.ruc.trim(),
      activo: true,
      fechaCreacion: new Date().toISOString(),
    };
    bd.proveedores.push(nuevo);
    await escribirAlmacenamiento(bd);
    return nuevo;
  });
};

export const dbImportarProveedores = async (
  entradas: EntradaProveedorImportado[],
): Promise<{ creados: number; duplicados: number }> => ejecutarEnCola(async () => {
  const bd = await leerAlmacenamiento();
  const ahora = new Date().toISOString();
  const nuevos: ProveedorDB[] = [];
  let duplicados = 0;
  for (const entrada of entradas) {
    const valores = [entrada.nombreComercial, entrada.razonSocial, entrada.ruc]
      .map((valor) => valor.trim());
    if (!valores.some(Boolean)) throw new Error('PROVEEDOR_DATOS_REQUERIDOS');
    const claves = valores.filter(Boolean).map((valor) => valor.toLocaleLowerCase('es-EC'));
    const coincide = [...bd.proveedores, ...nuevos].some((proveedor) =>
      [proveedor.nombreComercial, proveedor.razonSocial, proveedor.ruc]
        .some((valor) => valor && claves.includes(valor.trim().toLocaleLowerCase('es-EC')))
    );
    if (coincide) {
      duplicados += 1;
      continue;
    }
    nuevos.push({
      id: `PRV-${crypto.randomUUID()}`,
      nombreComercial: entrada.nombreComercial.trim(),
      razonSocial: entrada.razonSocial.trim(),
      ruc: entrada.ruc.trim(),
      activo: true,
      fechaCreacion: ahora,
    });
  }
  if (nuevos.length) {
    bd.proveedores.push(...nuevos);
    await escribirAlmacenamiento(bd);
  }
  return { creados: nuevos.length, duplicados };
});
