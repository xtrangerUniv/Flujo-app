import { fechaExcelIso, leerFilasExcel, valorExcel } from '../common/excel';
import type { CellValue } from 'read-excel-file/browser';

export interface ProyectoExcel {
  nombre: string;
  cliente: string;
  finalizado: boolean;
  fechaInicio: string;
  fechaLimite: string;
}

export interface ResultadoLecturaProyectos {
  proyectos: ProyectoExcel[];
  filasInvalidas: number;
}

const textoExcel = (valor: CellValue | null): string => String(valor ?? '').trim();

const esFinalizado = (valor: CellValue | null): boolean => {
  if (typeof valor === 'boolean') return valor;
  return ['1', 'true', 'si', 'sí', 'terminado', 'finalizado', 'completado', 'completed']
    .includes(textoExcel(valor).toLocaleLowerCase('es-EC'));
};

export const leerProyectosExcel = async (archivo: File): Promise<ResultadoLecturaProyectos> => {
  const filas = await leerFilasExcel(archivo);
  let filasInvalidas = 0;
  const proyectos = filas.flatMap(({ datos }) => {
    const nombre = textoExcel(valorExcel(datos, 'proyecto', 'nombre del proyecto', 'nombre'));
    const cliente = textoExcel(valorExcel(datos, 'cliente', 'nombre del cliente'));
    const fechaInicioOriginal = valorExcel(datos, 'fecha de inicio', 'fecha inicio', 'inicio');
    const fechaLimiteOriginal = valorExcel(
      datos,
      'fecha prevista a terminar',
      'fecha prevista de término',
      'fecha fin prevista',
      'fecha límite',
      'fecha limite',
      'fecha de termino',
      'fecha de finalizacion'
    );
    const fechaInicio = fechaExcelIso(fechaInicioOriginal);
    const fechaLimite = fechaExcelIso(fechaLimiteOriginal);
    if (
      !nombre ||
      !cliente ||
      (fechaInicioOriginal && !fechaInicio) ||
      (fechaLimiteOriginal && !fechaLimite)
    ) {
      filasInvalidas += 1;
      return [];
    }
    return [{
      nombre,
      cliente,
      finalizado: esFinalizado(valorExcel(datos, 'finalizado', 'estado', 'status')),
      fechaInicio,
      fechaLimite,
    }];
  });
  return { proyectos, filasInvalidas };
};
