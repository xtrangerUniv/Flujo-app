import readXlsxFile from 'read-excel-file/browser';
import type { CellValue } from 'read-excel-file/browser';

export interface FilaExcel {
  numero: number;
  datos: Record<string, CellValue | null>;
}

const normalizarEncabezado = (valor: string): string => valor
  .normalize('NFD')
  .replace(/\p{Diacritic}/gu, '')
  .toLocaleLowerCase('es-EC')
  .replace(/[\s_-]+/g, '')
  .trim();

export const leerFilasExcel = async (archivo: File): Promise<FilaExcel[]> => {
  if (archivo.size > 10 * 1024 * 1024) throw new Error('EXCEL_DEMASIADO_GRANDE');
  const hojas = await readXlsxFile(archivo, { dateFormat: 'yyyy-mm-dd' });
  const filas = hojas[0]?.data;
  if (!filas?.length) throw new Error('EXCEL_SIN_DATOS');

  const encabezados = filas[0].map((valor) => normalizarEncabezado(String(valor ?? '')));
  if (encabezados.every((encabezado) => !encabezado)) throw new Error('EXCEL_SIN_ENCABEZADOS');
  if (new Set(encabezados.filter(Boolean)).size !== encabezados.filter(Boolean).length) {
    throw new Error('EXCEL_ENCABEZADOS_DUPLICADOS');
  }

  return filas.slice(1).flatMap((fila, indice) => {
    const datos: Record<string, CellValue | null> = {};
    encabezados.forEach((encabezado, columna) => {
      if (encabezado) datos[encabezado] = fila[columna] ?? null;
    });
    return Object.values(datos).some((valor) => String(valor ?? '').trim())
      ? [{ numero: indice + 2, datos }]
      : [];
  });
};

export const valorExcel = (
  datos: Record<string, CellValue | null>,
  ...encabezados: string[]
): CellValue | null => {
  for (const encabezado of encabezados) {
    const valor = datos[normalizarEncabezado(encabezado)];
    if (valor !== null && valor !== undefined && String(valor).trim()) return valor;
  }
  return null;
};

export const fechaExcelIso = (valor: CellValue | null): string => {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return `${valor.getFullYear()}-${String(valor.getMonth() + 1).padStart(2, '0')}-${String(valor.getDate()).padStart(2, '0')}`;
  }
  if (typeof valor === 'number' && valor > 0) {
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.floor(valor) * 86_400_000);
    return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, '0')}-${String(fecha.getUTCDate()).padStart(2, '0')}`;
  }
  const texto = String(valor ?? '').trim();
  const iso = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const local = texto.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (!iso && !local) return '';
  const anio = Number(iso?.[1] ?? local?.[3]);
  const mes = Number(iso?.[2] ?? local?.[2]);
  const dia = Number(iso?.[3] ?? local?.[1]);
  const anioCompleto = anio < 100 ? (anio < 50 ? 2000 + anio : 1900 + anio) : anio;
  const fecha = new Date(Date.UTC(anioCompleto, mes - 1, dia));
  if (fecha.getUTCFullYear() !== anioCompleto || fecha.getUTCMonth() !== mes - 1 || fecha.getUTCDate() !== dia) return '';
  return `${anioCompleto}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
};
