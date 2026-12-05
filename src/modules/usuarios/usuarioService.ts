import type { TarjetaDB, UsuarioDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';

export const normalizarUsuario = (valor: string): string => valor.trim().toLocaleLowerCase('es-EC');

export const validarCredenciales = (nombre: string, contrasena: string, usuarios: UsuarioDB[]): UsuarioDB | undefined => {
  const usuario = normalizarUsuario(nombre);
  return usuarios.find((item) => item.activo && normalizarUsuario(item.nombre) === usuario && item.contrasena === contrasena);
};

export const validarNuevoUsuario = (entrada: {
  nombre: string;
  rol: UsuarioDB['rol'];
  tarjetas: string[];
}, usuarios: UsuarioDB[], tarjetasExistentes: TarjetaDB[], rolSolicitante: RolUsuario): { nombre: string; rol: UsuarioDB['rol']; tarjetas: string[] } => {
  if (rolSolicitante !== 'manager') throw new Error('USUARIO_NO_AUTORIZADO');
  const nombre = entrada.nombre.trim();
  if (!nombre) throw new Error('NOMBRE_USUARIO_REQUERIDO');
  if (usuarios.some((usuario) => normalizarUsuario(usuario.nombre) === normalizarUsuario(nombre))) throw new Error('USUARIO_INVALIDO');
  const tarjetas = entrada.tarjetas.map((tarjeta) => tarjeta.trim()).filter(Boolean);
  const tarjetasFinales = tarjetas.length ? tarjetas : [nombre];
  const nombres = tarjetasFinales.map(normalizarUsuario);
  if (new Set(nombres).size !== nombres.length || nombres.some((nombreTarjeta) => tarjetasExistentes.some((existente) => existente.activo && normalizarUsuario(existente.nombre) === nombreTarjeta))) {
    throw new Error('TARJETA_NOMBRE_DUPLICADO');
  }
  return { nombre, rol: entrada.rol, tarjetas: tarjetasFinales };
};

export const validarEdicionUsuario = (entrada: {
  id: string;
  nombre: string;
  rol: UsuarioDB['rol'];
  tarjetas: { id?: string; nombre: string }[];
}, usuarios: UsuarioDB[], tarjetasExistentes: TarjetaDB[], rolSolicitante: RolUsuario) => {
  if (rolSolicitante !== 'manager') throw new Error('USUARIO_NO_AUTORIZADO');
  const nombre = entrada.nombre.trim();
  if (!nombre) throw new Error('NOMBRE_USUARIO_REQUERIDO');
  if (!usuarios.some((usuario) => usuario.id === entrada.id)) throw new Error('USUARIO_NO_ENCONTRADO');
  if (usuarios.some((usuario) => usuario.id !== entrada.id && normalizarUsuario(usuario.nombre) === normalizarUsuario(nombre))) throw new Error('USUARIO_INVALIDO');
  const nombres = entrada.tarjetas.map((tarjeta) => normalizarUsuario(tarjeta.nombre));
  if (nombres.some((tarjeta) => !tarjeta)) throw new Error('NOMBRE_TARJETA_REQUERIDO');
  if (new Set(nombres).size !== nombres.length || nombres.some((nombreTarjeta) => tarjetasExistentes.some((tarjeta) => tarjeta.activo && tarjeta.usuarioId !== entrada.id && normalizarUsuario(tarjeta.nombre) === nombreTarjeta))) {
    throw new Error('TARJETA_NOMBRE_DUPLICADO');
  }
  return { ...entrada, nombre, tarjetas: entrada.tarjetas.map((tarjeta) => ({ ...tarjeta, nombre: tarjeta.nombre.trim() })) };
};

export const validarEliminarUsuario = (usuarioId: string, usuarios: UsuarioDB[], rolSolicitante: RolUsuario): void => {
  if (rolSolicitante !== 'manager') throw new Error('USUARIO_NO_AUTORIZADO');
  const usuario = usuarios.find((item) => item.id === usuarioId);
  if (!usuario) throw new Error('USUARIO_NO_ENCONTRADO');
  if (usuario.rol === 'manager' && usuarios.filter((item) => item.rol === 'manager').length === 1) throw new Error('ULTIMA_GERENCIA');
};

export const validarContrasena = (contrasena: string): string => {
  if (!contrasena.trim()) throw new Error('CONTRASENA_REQUERIDA');
  return contrasena;
};

export const validarTarjeta = (entrada: {
  id?: string;
  usuarioId: string;
  nombre: string;
  activo: boolean;
}, rolSolicitante: RolUsuario): { id?: string; usuarioId: string; nombre: string; activo: boolean } => {
  if (rolSolicitante !== 'manager') throw new Error('TARJETA_NO_AUTORIZADA');
  if (entrada.activo && !entrada.nombre.trim()) throw new Error('NOMBRE_TARJETA_REQUERIDO');
  return { ...entrada, nombre: entrada.nombre.trim() };
};
