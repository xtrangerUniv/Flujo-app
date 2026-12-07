import { create } from 'zustand';
import type { ProyectoDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';
import {
  cargarProyectos,
  eliminarProyecto,
  importarProyectos,
  guardarProyecto,
} from './proyectoRepository';
import type { ProyectoExcel } from './proyectoImportService';

interface EstadoProyectos {
  proyectos: ProyectoDB[];
  inicializar: () => Promise<void>;
  guardar: (entrada: { id?: string; nombre: string; cliente: string; finalizado: boolean; fechaInicio: string; fechaLimite: string }, rol: RolUsuario) => Promise<void>;
  importar: (entradas: ProyectoExcel[], rol: RolUsuario) => Promise<{ creados: number; duplicados: number }>;
  eliminar: (id: string, rol: RolUsuario) => Promise<void>;
}

export const useProyectosStore = create<EstadoProyectos>((set) => ({
  proyectos: [],
  inicializar: async () => set({ proyectos: await cargarProyectos() }),
  guardar: async (entrada, rol) => set({ proyectos: await guardarProyecto(entrada, rol) }),
  importar: async (entradas, rol) => {
    const resultado = await importarProyectos(entradas, rol);
    set({ proyectos: resultado.proyectos });
    return { creados: resultado.creados, duplicados: resultado.duplicados };
  },
  eliminar: async (id, rol) => set({ proyectos: await eliminarProyecto(id, rol) }),
}));
