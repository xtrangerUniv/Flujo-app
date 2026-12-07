import { create } from 'zustand';
import { dbCerrarSesion, type UsuarioDB } from './flujoDb';
import {
  guardarUsuarioSesion,
  hayTokenSesion,
  limpiarUsuarioSesion,
  obtenerUsuarioSesion,
} from './supabaseGateway';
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

const usuarioSesionGuardado = hayTokenSesion() ? obtenerUsuarioSesion() : null;

export const useConfigStore = create<EstadoConfigApp>((set) => ({
  rolActual: usuarioSesionGuardado?.rol ?? 'worker',
  trabajadorActual: usuarioSesionGuardado?.nombre ?? 'Diego G.',
  usuarioActualId: usuarioSesionGuardado?.id ?? '',
  autenticado: Boolean(usuarioSesionGuardado),

  cambiarRol: (nuevoRol) => {
    set({
      rolActual: nuevoRol,
      trabajadorActual: nuevoRol === 'manager' ? 'Gerencia' : 'Diego G.',
      usuarioActualId: nuevoRol === 'manager' ? 'USR-2' : 'USR-1',
    });
  },

  iniciarSesion: (usuario) => {
    guardarUsuarioSesion(usuario);
    set({
      usuarioActualId: usuario.id,
      trabajadorActual: usuario.nombre,
      rolActual: usuario.rol,
      autenticado: true,
    });
  },

  cerrarSesion: () => {
    limpiarUsuarioSesion();
    set({ autenticado: false, usuarioActualId: '', trabajadorActual: '' });
    void dbCerrarSesion().catch((error: unknown) => {
      console.error('No se pudo cerrar la sesión remota:', error);
    });
  },
}));
