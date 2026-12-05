import { create } from 'zustand';
import { dbCerrarSesion, type UsuarioDB } from './flujoDb';
import type { RolUsuario } from './roles';

interface EstadoConfigApp {
  rolActual: RolUsuario;
  trabajadorActual: string;
  usuarioActualId: string;
  autenticado: boolean;
  cambiarRol: (nuevoRol: RolUsuario) => void;
  iniciarSesion: (usuario: UsuarioDB) => void;
  cerrarSesion: () => void;
}

export const useConfigStore = create<EstadoConfigApp>((set) => ({
  rolActual: 'worker',
  trabajadorActual: 'Diego G.',
  usuarioActualId: '',
  autenticado: false,

  cambiarRol: (nuevoRol) => {
    set({
      rolActual: nuevoRol,
      trabajadorActual: nuevoRol === 'manager' ? 'Gerencia' : 'Diego G.',
      usuarioActualId: nuevoRol === 'manager' ? 'USR-2' : 'USR-1',
    });
  },

  iniciarSesion: (usuario) => set({
    usuarioActualId: usuario.id,
    trabajadorActual: usuario.nombre,
    rolActual: usuario.rol,
    autenticado: true,
  }),

  cerrarSesion: () => {
    set({ autenticado: false, usuarioActualId: '', trabajadorActual: '' });
    void dbCerrarSesion().catch((error: unknown) => {
      console.error('No se pudo cerrar la sesión remota:', error);
    });
  },
}));
