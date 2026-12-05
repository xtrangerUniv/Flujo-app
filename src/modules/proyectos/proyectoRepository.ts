import { dbEliminarProyecto, dbGuardarProyecto, dbObtenerSnapshot } from '../common/flujoDb';
import type { ProyectoDB } from '../common/flujoDb';
import type { RolUsuario } from '../common/roles';
import { validarEliminarProyecto, validarProyecto } from './proyectoService';

export const cargarProyectos = async (): Promise<ProyectoDB[]> => (await dbObtenerSnapshot()).proyectos;

export const guardarProyecto = async (entrada: {
  id?: string;
  nombre: string;
  cliente: string;
  finalizado: boolean;
  fechaLimite: string;
}, rol: RolUsuario): Promise<ProyectoDB[]> => {
  const snapshot = await dbObtenerSnapshot();
  await dbGuardarProyecto(validarProyecto(entrada, snapshot.proyectos, rol));
  return (await dbObtenerSnapshot()).proyectos;
};

export const eliminarProyecto = async (id: string, rol: RolUsuario): Promise<ProyectoDB[]> => {
  const snapshot = await dbObtenerSnapshot();
  validarEliminarProyecto(id, snapshot.proyectos, rol);
  await dbEliminarProyecto(id);
  return (await dbObtenerSnapshot()).proyectos;
};
