import type { MovimientoDB, ProveedorDB, TarjetaDB } from '../common/flujoDb';
import { obtenerNombreProveedor } from '../proveedores/proveedorService';

const normalizar = (valor: string): string => valor.trim().toLocaleLowerCase('es-EC');

const valorCsv = (valor: string | number): string => {
  const valorTexto = String(valor);
  const texto = typeof valor === 'string' && /^[\s]*[=+\-@]/.test(valorTexto)
    ? `'${valorTexto}`
    : valorTexto;
  return /[;"\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
};

const nombreArchivo = (): string => {
  const hoy = new Date();
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  return `movimientos-skc-${fecha}.csv`;
};

export const exportarMovimientosExcel = (
  movimientos: MovimientoDB[],
  proveedores: ProveedorDB[],
  tarjetas: TarjetaDB[],
): void => {
  const encabezados = [
    'Fecha',
    'Tipo',
    'Proyecto',
    'Categoría',
    'Cantidad',
    'Descripción',
    'Proveedor',
    'Nombre comercial',
    'RUC proveedor',
    'Razón social proveedor',
    'Estado de factura',
    'Número de factura',
    'Comprobante',
    'Responsable',
    'Registrado por',
    'Cuenta de origen',
    'Cuenta de destino',
    'Creado el',
  ];
  const filas = movimientos.map((movimiento) => {
    const proveedor = proveedores.find((item) =>
      [item.nombreComercial, item.razonSocial, item.ruc]
        .some((dato) => dato && normalizar(dato) === normalizar(movimiento.proveedor))
    );
    const tarjetaOrigen = tarjetas.find((tarjeta) => tarjeta.id === movimiento.tarjetaId);
    const tarjetaDestino = tarjetas.find((tarjeta) => tarjeta.id === movimiento.tarjetaDestinoId);
    const tipo = movimiento.tipo === 'expense'
      ? 'Gasto'
      : movimiento.tipo === 'income'
        ? 'Ingreso'
        : 'Transferencia';
    const estadoFactura = movimiento.tipo !== 'expense'
      ? ''
      : movimiento.facturaEstado === 'done'
        ? 'Con factura'
        : 'Sin factura';
    return [
      movimiento.fecha,
      tipo,
      movimiento.proyecto,
      movimiento.categoria,
      Number(movimiento.monto).toFixed(2).replace('.', ','),
      movimiento.descripcion,
      proveedor ? obtenerNombreProveedor(proveedor) : movimiento.proveedor,
      proveedor?.nombreComercial || '',
      proveedor?.ruc || '',
      proveedor?.razonSocial || '',
      estadoFactura,
      movimiento.numeroFactura,
      movimiento.nombreFotoFactura,
      movimiento.persona,
      movimiento.creadoPor,
      tarjetaOrigen?.nombre || '',
      tarjetaDestino?.nombre || '',
      movimiento.fechaCreacion,
    ];
  });
  const contenido = `\uFEFF${[encabezados, ...filas].map((fila) => fila.map(valorCsv).join(';')).join('\r\n')}`;
  const archivo = new Blob([contenido], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo();
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  URL.revokeObjectURL(url);
};
