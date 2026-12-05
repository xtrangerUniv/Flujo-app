import { create } from 'zustand';
import type { ProyectoDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';
import {
  cargarProyectos,
  eliminarProyecto,
  guardarProyecto,
} from './proyectoRepository';

interface EstadoProyectos {
  proyectos: ProyectoDB[];
  inicializar: () => Promise<void>;
  guardar: (entrada: { id?: string; nombre: string; cliente: string; finalizado: boolean; fechaLimite: string }, rol: RolUsuario) => Promise<void>;
  eliminar: (id: string, rol: RolUsuario) => Promise<void>;
}

export const useProyectosStore = create<EstadoProyectos>((set) => ({
  proyectos: [],
  inicializar: async () => set({ proyectos: await cargarProyectos() }),
  guardar: async (entrada, rol) => set({ proyectos: await guardarProyecto(entrada, rol) }),
  eliminar: async (id, rol) => set({ proyectos: await eliminarProyecto(id, rol) }),
}));
