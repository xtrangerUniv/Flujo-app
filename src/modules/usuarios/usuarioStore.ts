import { create } from 'zustand';
import type { TarjetaDB, UsuarioDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';
import {
  actualizarContrasena,
  cargarUsuarios,
  crearUsuario,
  eliminarUsuario,
  guardarMedio,
  guardarUsuario,
} from './usuarioRepository';

interface EstadoUsuarios {
  usuarios: UsuarioDB[];
  tarjetas: TarjetaDB[];
  inicializar: () => Promise<void>;
  crear: (entrada: { nombre: string; rol: UsuarioDB['rol']; tarjetas: string[] }, rol: RolUsuario) => Promise<void>;
  guardar: (entrada: { id: string; nombre: string; rol: UsuarioDB['rol']; tarjetas: { id?: string; nombre: string }[] }, rol: RolUsuario) => Promise<void>;
  eliminar: (id: string, rol: RolUsuario) => Promise<void>;
  cambiarContrasena: (id: string, contrasena: string) => Promise<void>;
  guardarMedio: (entrada: { id?: string; usuarioId: string; nombre: string; activo: boolean }, rol: RolUsuario) => Promise<void>;
}

const actualizarEstado = (snapshot: Awaited<ReturnType<typeof cargarUsuarios>>, set: (parcial: Partial<EstadoUsuarios>) => void) => {
  set({ usuarios: snapshot.usuarios, tarjetas: snapshot.tarjetas });
};

export const useUsuariosStore = create<EstadoUsuarios>((set) => ({
  usuarios: [],
  tarjetas: [],
  inicializar: async () => actualizarEstado(await cargarUsuarios(), set),
  crear: async (entrada, rol) => actualizarEstado(await crearUsuario(entrada, rol), set),
  guardar: async (entrada, rol) => actualizarEstado(await guardarUsuario(entrada, rol), set),
  eliminar: async (id, rol) => actualizarEstado(await eliminarUsuario(id, rol), set),
  cambiarContrasena: async (id, contrasena) => { await actualizarContrasena(id, contrasena); },
  guardarMedio: async (entrada, rol) => actualizarEstado(await guardarMedio(entrada, rol), set),
}));
