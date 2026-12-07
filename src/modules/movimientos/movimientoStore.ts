import { create } from 'zustand';
import type {
  CategoriaDB,
  MovimientoDB,
  ProveedorDB,
} from '../common/flujoDb';
import {
  cargarDatosInicialesRepositorio,
  eliminarMovimientoRepositorio,
  importarProveedoresRepositorio,
  registrarOActualizarMovimientoRepositorio,
  guardarProveedorRepositorio,
  transferirEntreTarjetasRepositorio,
} from './movimientoRepository';
import type { DatosEntradaMovimiento, DatosEntradaProveedor } from './movimientoService';
import type { ProveedorExcel } from '../proveedores/proveedorImportService';
import type { RolUsuario } from '../common/roles';

interface EstadoFlujoStore {
  // Datos sincronizados desde BD
  movimientos: MovimientoDB[];
  proveedores: ProveedorDB[];
  categorias: CategoriaDB[];

  inicializarDatos: () => Promise<void>;
  guardarMovimiento: (
    entrada: DatosEntradaMovimiento,
    rol: RolUsuario,
    trabajadorActual: string
  ) => Promise<string>;
  eliminarMovimiento: (id: string) => Promise<void>;
  guardarProveedor: (entrada: DatosEntradaProveedor) => Promise<void>;
  importarProveedores: (entradas: ProveedorExcel[], rol: RolUsuario) => Promise<{ creados: number; duplicados: number }>;
  registrarTransferencia: (entrada: { monto: number; tarjetaOrigenId: string; tarjetaDestinoId: string; usuarioActualId: string }) => Promise<void>;
}

export const useMovimientosStore = create<EstadoFlujoStore>((set, get) => ({
  movimientos: [],
  proveedores: [],
  categorias: [],

  inicializarDatos: async () => {
    const snapshot = await cargarDatosInicialesRepositorio();
    set({
      movimientos: snapshot.movimientos,
      proveedores: snapshot.proveedores,
      categorias: snapshot.categorias,
    });
  },

  guardarMovimiento: async (entrada, rol, trabajadorActual) => {
    const estado = get();
    const existente = entrada.id
      ? estado.movimientos.find((m) => m.id === entrada.id)
      : undefined;

    const nuevoSnapshot = await registrarOActualizarMovimientoRepositorio(entrada, {
      rol,
      trabajadorActual,
      categorias: estado.categorias,
      movimientoExistente: existente,
    });
    set({ movimientos: nuevoSnapshot.movimientos, proveedores: nuevoSnapshot.proveedores });
    const movimientoGuardado = entrada.id
      ? nuevoSnapshot.movimientos.find((movimiento) => movimiento.id === entrada.id)
      : nuevoSnapshot.movimientos[0];
    if (!movimientoGuardado) throw new Error('MOVIMIENTO_NO_GUARDADO');
    return movimientoGuardado.id;
  },

  eliminarMovimiento: async (id) => {
    const nuevoSnapshot = await eliminarMovimientoRepositorio(id);
    set({ movimientos: nuevoSnapshot.movimientos });
  },

  guardarProveedor: async (entrada) => {
    const nuevoSnapshot = await guardarProveedorRepositorio(entrada);
    set({ proveedores: nuevoSnapshot.proveedores });
  },

  importarProveedores: async (entradas, rol) => {
    const resultado = await importarProveedoresRepositorio(entradas, rol);
    set({ proveedores: resultado.snapshot.proveedores });
    return { creados: resultado.creados, duplicados: resultado.duplicados };
  },

  registrarTransferencia: async (entrada) => {
    const hoy = new Date();
    const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    const snapshot = await transferirEntreTarjetasRepositorio({
      ...entrada,
      fecha,
    });
    set({ movimientos: snapshot.movimientos });
  },

}));
