import type { ProveedorDB } from '../common/flujoDb';

export const obtenerNombreProveedor = (proveedor: ProveedorDB): string =>
  proveedor.nombreComercial.trim() || proveedor.razonSocial?.trim() || proveedor.ruc?.trim() || 'Proveedor sin nombre';

export const obtenerDatosPendientesProveedor = (proveedor: ProveedorDB): string[] => [
  !proveedor.nombreComercial?.trim() ? 'nombre comercial' : '',
  !proveedor.ruc?.trim() ? 'RUC' : '',
  !proveedor.razonSocial?.trim() ? 'razón social' : '',
].filter(Boolean);

export const ordenarProveedoresPorCreacion = (proveedores: ProveedorDB[]): ProveedorDB[] =>
  [...proveedores].sort((a, b) =>
    (b.fechaCreacion || '').localeCompare(a.fechaCreacion || '') || a.id.localeCompare(b.id)
  );
