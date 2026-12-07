import { leerFilasExcel, valorExcel } from '../common/excel';

export interface ProveedorExcel {
  nombreComercial: string;
  razonSocial: string;
  ruc: string;
}

export interface ResultadoLecturaProveedores {
  proveedores: ProveedorExcel[];
  filasInvalidas: number;
}

export const leerProveedoresExcel = async (archivo: File): Promise<ResultadoLecturaProveedores> => {
  const filas = await leerFilasExcel(archivo);
  let filasInvalidas = 0;
  const proveedores = filas.flatMap(({ datos }) => {
    const proveedor = {
      ruc: String(valorExcel(datos, 'ruc', 'identificación fiscal') ?? '').trim(),
      nombreComercial: String(valorExcel(datos, 'nombre comercial', 'nombre') ?? '').trim(),
      razonSocial: String(valorExcel(datos, 'razón social', 'razon social') ?? '').trim(),
    };
    if (!proveedor.ruc && !proveedor.nombreComercial && !proveedor.razonSocial) {
      filasInvalidas += 1;
      return [];
    }
    return [proveedor];
  });
  return { proveedores, filasInvalidas };
};
