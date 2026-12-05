export const formatearMoneda = (valor: number): string => {
  const numero = Number(valor) || 0;
  const absoluto =
    '$' +
    Math.abs(numero).toLocaleString('es-EC', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return numero < 0 ? `−${absoluto}` : absoluto;
};

export const formatearFechaHumana = (fechaIso: string): string => {
  if (!fechaIso || !/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) return fechaIso || '';
  const [anio, mes, dia] = fechaIso.split('-');
  return `${dia}/${mes}/${anio}`;
};

export const formatearFechaCorta = (fechaIso: string): string => {
  if (!fechaIso || !/^\d{4}-\d{2}-\d{2}$/.test(fechaIso)) return fechaIso || '';
  const [anio, mes, dia] = fechaIso.split('-');
  return `${dia}/${mes}/${anio.slice(-2)}`;
};
