import type { MovimientoDB, ProyectoDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';

export interface ResumenFinancieroProyecto {
  ingresos: number;
  egresos: number;
  resultado: number;
}

export const normalizarTexto = (valor: string): string => valor.trim().toLocaleLowerCase('es-EC');

export const calcularResumenFinancieroProyecto = (
  proyecto: ProyectoDB,
  movimientos: MovimientoDB[]
): ResumenFinancieroProyecto => {
  const movimientosDelProyecto = movimientos.filter((movimiento) => movimiento.proyecto === proyecto.nombre);
  const ingresos = movimientosDelProyecto.filter((movimiento) => movimiento.tipo === 'income').reduce((total, movimiento) => total + Number(movimiento.monto), 0);
  const egresos = movimientosDelProyecto.filter((movimiento) => movimiento.tipo === 'expense').reduce((total, movimiento) => total + Number(movimiento.monto), 0);
  return { ingresos, egresos, resultado: ingresos - egresos };
};

export const calcularDiasRestantes = (fechaLimite: string, hoy = new Date()): number | null => {
  const coincidencia = fechaLimite.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!coincidencia) return null;
  const [, anio, mes, dia] = coincidencia;
  const limite = Date.UTC(Number(anio), Number(mes) - 1, Number(dia));
  const hoyUtc = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((limite - hoyUtc) / 86_400_000);
};

const fechaIsoValida = (valor: string): boolean => {
  const fecha = valor.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!fecha) return false;
  const [, anio, mes, dia] = fecha;
  const validada = new Date(Date.UTC(Number(anio), Number(mes) - 1, Number(dia)));
  return validada.getUTCFullYear() === Number(anio) &&
    validada.getUTCMonth() === Number(mes) - 1 &&
    validada.getUTCDate() === Number(dia);
};

export const validarProyecto = (entrada: {
  id?: string;
  nombre: string;
  cliente: string;
  finalizado: boolean;
  fechaInicio: string;
  fechaLimite: string;
}, proyectos: ProyectoDB[], rolSolicitante: RolUsuario) => {
  if (rolSolicitante !== 'manager') throw new Error('PROYECTO_NO_AUTORIZADO');
  const nombre = entrada.nombre.trim();
  const cliente = entrada.cliente.trim();
  if (!nombre || !cliente) throw new Error('PROYECTO_DATOS_REQUERIDOS');
  if (proyectos.some((proyecto) => proyecto.id !== entrada.id && normalizarTexto(proyecto.nombre) === normalizarTexto(nombre))) {
    throw new Error('PROYECTO_NOMBRE_DUPLICADO');
  }
  const fechaInicio = entrada.fechaInicio.trim();
  const fechaLimite = entrada.fechaLimite.trim();
  if (fechaInicio && !fechaIsoValida(fechaInicio)) throw new Error('FECHA_INICIO_INVALIDA');
  if (fechaLimite && !fechaIsoValida(fechaLimite)) throw new Error('FECHA_LIMITE_INVALIDA');
  return { ...entrada, nombre, cliente, fechaInicio, fechaLimite };
};

export const validarEliminarProyecto = (id: string, proyectos: ProyectoDB[], rolSolicitante: RolUsuario): void => {
  if (rolSolicitante !== 'manager') throw new Error('PROYECTO_NO_AUTORIZADO');
  if (!proyectos.some((proyecto) => proyecto.id === id)) throw new Error('PROYECTO_NO_ENCONTRADO');
};
