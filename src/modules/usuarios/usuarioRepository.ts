import {
  dbCambiarContrasena,
  dbCrearUsuario,
  dbEliminarUsuario,
  dbGuardarTarjeta,
  dbGuardarUsuario,
  dbObtenerSnapshot,
} from '../common/flujoDb';
import type { UsuarioDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';
import {
  validarContrasena,
  validarEdicionUsuario,
  validarEliminarUsuario,
  validarNuevoUsuario,
  validarTarjeta,
} from './usuarioService';

export const cargarUsuarios = async () => {
  const snapshot = await dbObtenerSnapshot();
  return { usuarios: snapshot.usuarios, tarjetas: snapshot.tarjetas };
};

export const crearUsuario = async (entrada: {
  nombre: string;
  rol: UsuarioDB['rol'];
  tarjetas: string[];
}, rol: RolUsuario) => {
  const snapshot = await dbObtenerSnapshot();
  await dbCrearUsuario(validarNuevoUsuario(entrada, snapshot.usuarios, snapshot.tarjetas, rol));
  return cargarUsuarios();
};

export const guardarUsuario = async (entrada: {
  id: string;
  nombre: string;
  rol: UsuarioDB['rol'];
  tarjetas: { id?: string; nombre: string }[];
}, rol: RolUsuario) => {
  const snapshot = await dbObtenerSnapshot();
  await dbGuardarUsuario(validarEdicionUsuario(entrada, snapshot.usuarios, snapshot.tarjetas, rol));
  return cargarUsuarios();
};

export const eliminarUsuario = async (id: string, rol: RolUsuario) => {
  const snapshot = await dbObtenerSnapshot();
  validarEliminarUsuario(id, snapshot.usuarios, rol);
  await dbEliminarUsuario(id);
  return cargarUsuarios();
};

export const actualizarContrasena = (id: string, contrasena: string) =>
  dbCambiarContrasena(id, validarContrasena(contrasena));

export const guardarMedio = async (entrada: {
  id?: string;
  usuarioId: string;
  nombre: string;
  activo: boolean;
}, rol: RolUsuario) => {
  await dbGuardarTarjeta(validarTarjeta(entrada, rol));
  return cargarUsuarios();
};
