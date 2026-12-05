import type { CategoriaDB, EstadoDocumento, MovimientoDB, ProyectoDB, TarjetaDB, UsuarioDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';

export interface DatosEntradaMovimiento {
  id?: string;
  fecha: string;
  proyecto: string;
  categoria: string;
  monto: number;
  descripcion: string;
  facturaEstado: EstadoDocumento;
  proveedor?: string;
  numeroFactura?: string;
  fotoFactura?: string;
  nombreFotoFactura?: string;
  tarjetaId?: string;
}

export interface PosibleDuplicado {
  gasto?: MovimientoDB;
  factura?: MovimientoDB;
}

export interface DatosEntradaProveedor {
  id?: string;
  nombreComercial: string;
  razonSocial: string;
  ruc: string;
}

export const detectarDuplicadosEntrada = (
  entrada: Pick<DatosEntradaMovimiento, 'fecha' | 'proyecto' | 'categoria' | 'monto' | 'facturaEstado' | 'proveedor' | 'numeroFactura'>,
  movimientos: MovimientoDB[],
  excluirId?: string
): PosibleDuplicado => {
  const normalizar = (valor: string) => valor.trim().toLocaleLowerCase('es-EC');
  const fechaEntrada = Date.parse(`${entrada.fecha}T00:00:00Z`);
  const gasto = movimientos.find((movimiento) =>
    movimiento.id !== excluirId && movimiento.tipo === 'expense' &&
    movimiento.fecha === entrada.fecha &&
    normalizar(movimiento.categoria) === normalizar(entrada.categoria) &&
    normalizar(movimiento.proyecto) === normalizar(entrada.proyecto) &&
    Number(movimiento.monto) === Number(entrada.monto)
  );
  const proveedor = normalizar(entrada.proveedor || '');
  const numeroFactura = normalizar(entrada.numeroFactura || '');
  const factura = entrada.facturaEstado === 'done' && proveedor && numeroFactura
    ? movimientos.find((movimiento) =>
        {
          const diferenciaDias = Math.abs(
            (Date.parse(`${movimiento.fecha}T00:00:00Z`) - fechaEntrada) / 86_400_000
          );
          return movimiento.id !== excluirId && movimiento.tipo === 'expense' &&
            normalizar(movimiento.proveedor) === proveedor &&
            normalizar(movimiento.numeroFactura) === numeroFactura &&
            diferenciaDias <= 10;
        }
      )
    : undefined;
  return { gasto, factura };
};

export const detectarAlertasDuplicado = (movimiento: MovimientoDB, movimientos: MovimientoDB[]): PosibleDuplicado => {
  if (movimiento.tipo !== 'expense') return {};
  return detectarDuplicadosEntrada(movimiento, movimientos, movimiento.id);
};

// Los datos necesarios que faltan dejan el registro pendiente; los obligatorios se validan al guardar.
export const verificarEsPendiente = (item: MovimientoDB): boolean => {
  if (item.tipo !== 'expense') return false;
  const categoria = item.categoria.trim().toLowerCase();
  if (['bebida', 'materiales', 'servicio', 'servicios'].includes(categoria) && !item.descripcion.trim()) {
    return true;
  }
  if (item.facturaEstado === 'done') {
    return !item.proveedor.trim() || !item.numeroFactura.trim();
  }
  return false;
};

export const verificarEsFacturaCompleta = (item: MovimientoDB): boolean => {
  return (
    item.tipo === 'expense' &&
    item.facturaEstado === 'done' &&
    Boolean(item.proveedor.trim()) &&
    Boolean(item.numeroFactura.trim())
  );
};

export const calcularSaldoDisponible = (
  movimientos: MovimientoDB[],
  trabajadorActual: string,
  tarjetas: TarjetaDB[] = [],
  usuarioActualId = ''
): number => {
  const tarjetasPropias = tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioActualId);
  const idsPropios = new Set(tarjetasPropias.map((tarjeta) => tarjeta.id));
  return movimientos.reduce((saldo, movimiento) => {
    if (movimiento.tipo === 'income' && idsPropios.has(movimiento.tarjetaId || '')) {
      return saldo + Number(movimiento.monto);
    }
    if (movimiento.tipo === 'expense' &&
      (idsPropios.has(movimiento.tarjetaId || '') || (!movimiento.tarjetaId && movimiento.persona === trabajadorActual))) {
      return saldo - Number(movimiento.monto);
    }
    if (movimiento.tipo === 'transfer' && idsPropios.has(movimiento.tarjetaId || '')) {
      return saldo - Number(movimiento.monto);
    }
    if (movimiento.tipo === 'transfer' && idsPropios.has(movimiento.tarjetaDestinoId || '')) {
      return saldo + Number(movimiento.monto);
    }
    return saldo;
  }, 0);
};

const validarFechaIso = (fechaTexto: string): string => {
  const fecha = fechaTexto.trim();
  const coincidencia = fecha.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!coincidencia) throw new Error('FECHA_REQUERIDA');
  const [, anio, mes, dia] = coincidencia;
  const fechaValidada = new Date(Number(anio), Number(mes) - 1, Number(dia));
  if (fechaValidada.getFullYear() !== Number(anio) || fechaValidada.getMonth() !== Number(mes) - 1 || fechaValidada.getDate() !== Number(dia)) {
    throw new Error('FECHA_INVALIDA');
  }
  return fecha;
};

export type MovimientoParaGuardar = Omit<MovimientoDB, 'fechaCreacion' | 'fechaModificacion' | 'activo' | 'id'> & { id?: string };

export const validarEntradaMovimiento = (
  entrada: DatosEntradaMovimiento,
  contexto: {
    rol: RolUsuario;
    trabajadorActual: string;
    proyectos: ProyectoDB[];
    categorias: CategoriaDB[];
    tarjetas: TarjetaDB[];
    usuarios: UsuarioDB[];
    movimientoExistente?: MovimientoDB;
  }
): MovimientoParaGuardar => {
  const { rol, trabajadorActual, proyectos, categorias, tarjetas, usuarios, movimientoExistente } = contexto;
  const fecha = validarFechaIso(entrada.fecha);

  const proyectoEncontrado = proyectos.find(
    (p) => p.nombre.toLowerCase() === entrada.proyecto.trim().toLowerCase() &&
      ((p.activo && !p.finalizado) || movimientoExistente?.proyecto === p.nombre)
  );
  if (!proyectoEncontrado) {
    throw new Error('PROYECTO_INVALIDO');
  }

  if (!entrada.categoria.trim()) {
    throw new Error('CATEGORIA_REQUERIDA');
  }

  const montoNumerico = Number(entrada.monto);
  if (!montoNumerico || montoNumerico <= 0) {
    throw new Error('MONTO_INVALIDO');
  }

  const categoriaEncontrada = categorias.find(
    (c) => c.nombre.toLowerCase() === entrada.categoria.trim().toLowerCase()
  );
  if (!categoriaEncontrada) throw new Error('CATEGORIA_INVALIDA');

  const nombreCategoria = categoriaEncontrada.nombre;
  const tipoMovimiento = categoriaEncontrada.tipo;
  const esIngreso = tipoMovimiento === 'income';

  if (esIngreso && rol !== 'manager') {
    throw new Error('INGRESO_NO_PERMITIDO');
  }

  const usuarioActual = usuarios.find((usuario) => usuario.nombre.trim().toLocaleLowerCase('es-EC') === trabajadorActual.trim().toLocaleLowerCase('es-EC'));
  const tarjetasDisponibles = tarjetas.filter((tarjeta) => tarjeta.activo && (esIngreso || tarjeta.usuarioId === usuarioActual?.id));
  if (tarjetasDisponibles.length === 0) throw new Error('TARJETA_REQUERIDA');
  const tarjetaId = entrada.tarjetaId || movimientoExistente?.tarjetaId || tarjetasDisponibles[0].id;
  const tarjetaSeleccionada = tarjetasDisponibles.find((tarjeta) => tarjeta.id === tarjetaId);
  if (!tarjetaSeleccionada) {
    throw new Error('TARJETA_INVALIDA');
  }

  const creador =
    movimientoExistente?.creadoPor || (rol === 'manager' ? 'Gerencia' : trabajadorActual);
  const personaResponsable = esIngreso
    ? usuarios.find((usuario) => usuario.id === tarjetaSeleccionada.usuarioId)?.nombre || 'Proyecto'
    : movimientoExistente?.persona || trabajadorActual;

  const estadoFactura: EstadoDocumento = esIngreso ? 'none' : entrada.facturaEstado;

  return {
    id: entrada.id,
    fecha,
    proyecto: proyectoEncontrado.nombre,
    categoria: nombreCategoria,
    monto: montoNumerico,
    tipo: tipoMovimiento,
    descripcion: (entrada.descripcion || '').trim(),
    persona: personaResponsable,
    creadoPor: creador,
    facturaEstado: estadoFactura,
    proveedor: estadoFactura === 'done' ? (entrada.proveedor || '').trim() : '',
    numeroFactura: estadoFactura === 'done' ? (entrada.numeroFactura || '').trim() : '',
    fotoFactura: estadoFactura === 'done' ? entrada.fotoFactura || '' : '',
    nombreFotoFactura: estadoFactura === 'done' ? entrada.nombreFotoFactura || '' : '',
    tarjetaId,
  };
};

export const validarTransferencia = (entrada: {
  fecha: string;
  monto: number;
  tarjetaOrigenId: string;
  tarjetaDestinoId: string;
  tarjetas: TarjetaDB[];
  usuarioActualId: string;
}): void => {
  validarFechaIso(entrada.fecha);
  const origen = entrada.tarjetas.find((tarjeta) => tarjeta.id === entrada.tarjetaOrigenId && tarjeta.activo);
  const destino = entrada.tarjetas.find((tarjeta) => tarjeta.id === entrada.tarjetaDestinoId && tarjeta.activo);
  if (!origen || !destino || origen.id === destino.id) throw new Error('TARJETA_TRANSFERENCIA_INVALIDA');
  if (origen.usuarioId !== entrada.usuarioActualId) throw new Error('TARJETA_ORIGEN_INVALIDA');
  if (!Number.isFinite(entrada.monto) || entrada.monto <= 0) throw new Error('MONTO_INVALIDO');
};

export const validarNuevoProveedor = (entrada: DatosEntradaProveedor): DatosEntradaProveedor => {
  const proveedor = {
    ...entrada,
    nombreComercial: entrada.nombreComercial.trim(),
    razonSocial: entrada.razonSocial.trim(),
    ruc: entrada.ruc.trim(),
  };
  if (!proveedor.nombreComercial && !proveedor.razonSocial && !proveedor.ruc) {
    throw new Error('PROVEEDOR_DATOS_REQUERIDOS');
  }
  return proveedor;
};

