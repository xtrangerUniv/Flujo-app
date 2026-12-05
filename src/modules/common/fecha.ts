export const parsearFechaOmnibar = (texto: string): string | null => {
  const coincidencia = texto.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!coincidencia) return null;

  const [, diaTexto, mesTexto, anioTexto] = coincidencia;
  const anio = anioTexto.length === 2 ? `20${anioTexto}` : anioTexto;
  const dia = String(diaTexto).padStart(2, '0');
  const mes = String(mesTexto).padStart(2, '0');
  const fecha = new Date(Number(anio), Number(mes) - 1, Number(dia));
  if (fecha.getFullYear() !== Number(anio) || fecha.getMonth() !== Number(mes) - 1 || fecha.getDate() !== Number(dia)) {
    return null;
  }
  return `${anio}-${mes}-${dia}`;
};
