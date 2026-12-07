import {
  dbCrearTransferencia,
  dbEliminarMovimientoLogico,
  dbImportarProveedores,
  dbGuardarMovimiento,
  dbGuardarProveedor,
  dbObtenerSnapshot,
} from '../common/flujoDb';
import type { BaseDatosEsquema, MovimientoDB } from '../common/flujoDb';
import {
  validarEntradaMovimiento,
  validarNuevoProveedor,
  validarTransferencia,
} from './movimientoService';
import type { DatosEntradaMovimiento, DatosEntradaProveedor } from './movimientoService';
import type { RolUsuario } from '../common/roles';
import type { ProveedorExcel } from '../proveedores/proveedorImportService';

export const cargarDatosInicialesRepositorio = (): Promise<BaseDatosEsquema> => dbObtenerSnapshot();

export const registrarOActualizarMovimientoRepositorio = async (
  entrada: DatosEntradaMovimiento,
  contexto: {
    rol: RolUsuario;
    trabajadorActual: string;
    categorias: BaseDatosEsquema['categorias'];
    movimientoExistente?: MovimientoDB;
  }
): Promise<{ snapshot: BaseDatosEsquema; movimientoId: string }> => {
  const snapshot = await dbObtenerSnapshot();
  const movimiento = validarEntradaMovimiento(entrada, {
    ...contexto,
    proyectos: snapshot.proyectos,
    tarjetas: snapshot.tarjetas,
    usuarios: snapshot.usuarios,
  });
  const guardado = await dbGuardarMovimiento(movimiento);
  return { snapshot: await dbObtenerSnapshot(), movimientoId: guardado.id };
};

export const transferirEntreTarjetasRepositorio = async (entrada: {
  fecha: string;
  monto: number;
  tarjetaOrigenId: string;
  tarjetaDestinoId: string;
  usuarioActualId: string;
}): Promise<BaseDatosEsquema> => {
  const snapshot = await dbObtenerSnapshot();
  validarTransferencia({ ...entrada, tarjetas: snapshot.tarjetas });
  const { fecha, monto, tarjetaOrigenId, tarjetaDestinoId } = entrada;
  await dbCrearTransferencia({ fecha, monto, tarjetaOrigenId, tarjetaDestinoId });
  return dbObtenerSnapshot();
};

export const eliminarMovimientoRepositorio = async (id: string): Promise<BaseDatosEsquema> => {
  await dbEliminarMovimientoLogico(id);
  return dbObtenerSnapshot();
};

export const guardarProveedorRepositorio = async (entrada: DatosEntradaProveedor): Promise<BaseDatosEsquema> => {
  await dbGuardarProveedor(validarNuevoProveedor(entrada));
  return dbObtenerSnapshot();
};

export const importarProveedoresRepositorio = async (
  entradas: ProveedorExcel[],
  rol: RolUsuario,
): Promise<{ snapshot: BaseDatosEsquema; creados: number; duplicados: number }> => {
  if (rol !== 'manager') throw new Error('PROVEEDOR_NO_AUTORIZADO');
  const resultado = await dbImportarProveedores(entradas);
  return { ...resultado, snapshot: await dbObtenerSnapshot() };
};
