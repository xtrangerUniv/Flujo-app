import { dbEliminarProyecto, dbGuardarProyecto, dbImportarProyectos, dbObtenerSnapshot } from '../common/flujoDb';
import type { ProyectoDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';
import { validarEliminarProyecto, validarProyecto } from './proyectoService';
import type { ProyectoExcel } from './proyectoImportService';

export const cargarProyectos = async (): Promise<ProyectoDB[]> => (await dbObtenerSnapshot()).proyectos;

export const guardarProyecto = async (entrada: {
  id?: string;
  nombre: string;
  cliente: string;
  finalizado: boolean;
  fechaInicio: string;
  fechaLimite: string;
}, rol: RolUsuario): Promise<ProyectoDB[]> => {
  const snapshot = await dbObtenerSnapshot();
  await dbGuardarProyecto(validarProyecto(entrada, snapshot.proyectos, rol));
  return (await dbObtenerSnapshot()).proyectos;
};

export const importarProyectos = async (
  entradas: ProyectoExcel[],
  rol: RolUsuario,
): Promise<{ proyectos: ProyectoDB[]; creados: number; duplicados: number }> => {
  if (rol !== 'manager') throw new Error('PROYECTO_NO_AUTORIZADO');
  const resultado = await dbImportarProyectos(entradas);
  return { ...resultado, proyectos: (await dbObtenerSnapshot()).proyectos };
};

export const eliminarProyecto = async (id: string, rol: RolUsuario): Promise<ProyectoDB[]> => {
  const snapshot = await dbObtenerSnapshot();
  validarEliminarProyecto(id, snapshot.proyectos, rol);
  await dbEliminarProyecto(id);
  return (await dbObtenerSnapshot()).proyectos;
};
