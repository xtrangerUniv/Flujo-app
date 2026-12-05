import type { MovimientoDB, ProyectoDB, TarjetaDB, UsuarioDB } from '../common/flujoDb';
import { detectarAlertasDuplicado, verificarEsFacturaCompleta, verificarEsPendiente } from './movimientoService';
import type { PosibleDuplicado } from './movimientoService';
import { formatearFechaHumana } from '../common/formato';
import type { RolUsuario } from '../common/roles';

export type ModoAgrupacion = 'project' | 'date';
export type ModoFiltroOmnibar = 'project' | 'date' | null;
export type FiltroEstadoOmnibar = 'all' | 'pending' | 'done' | 'none';
export type EtiquetaEstadoMovimiento = 'Sin factura' | 'Pendiente' | 'Factura' | null;

export interface MovimientoVista extends MovimientoDB {
  titulo: string;
  subtitulo: string;
  etiquetaEstado: EtiquetaEstadoMovimiento;
  esPendiente: boolean;
  esFacturaCompleta: boolean;
  alertasDuplicado: PosibleDuplicado;
}

export const obtenerTextoAlertaDuplicado = (alertas: PosibleDuplicado): string => {
  if (alertas.gasto && alertas.factura) return 'Posible gasto y factura duplicados.';
  if (alertas.factura) return 'Posible factura duplicada.';
  if (alertas.gasto) return 'Posible gasto duplicado.';
  return '';
};

export interface SubgrupoVista {
  clave: string;
  titulo: string;
  proyectoPreset: string;
  fechaPreset: string;
  items: MovimientoVista[];
}

export interface GrupoVista {
  clave: string;
  titulo: string;
  subtitulo: string;
  totalIngresos: number;
  totalEgresos: number;
  subgrupos: SubgrupoVista[];
}

export interface SaldoTrabajadorVista {
  usuarioId: string;
  nombre: string;
  iniciales: string;
  cantidadMovimientos: number;
  totalIngresos: number;
  totalEgresos: number;
  saldo: number;
}

export const obtenerEtiquetaEstado = (item: MovimientoDB): EtiquetaEstadoMovimiento => {
  if (item.tipo !== 'expense') return null;
  if (verificarEsPendiente(item)) return 'Pendiente';
  if (item.facturaEstado === 'done') return 'Factura';
  return 'Sin factura';
};

export const transformarMovimientoParaVista = (item: MovimientoDB, movimientos: MovimientoDB[]): MovimientoVista => {
  const esPendiente = verificarEsPendiente(item);
  const esFacturaCompleta = verificarEsFacturaCompleta(item);
  const titulo = item.categoria.trim() || 'Sin categoría';
  const desc = item.descripcion.trim() || 'Sin descripción';
  const subtitulo = esFacturaCompleta
    ? `${item.proveedor.trim()}(${desc}) ${item.numeroFactura.trim()}`
    : desc;

  return {
    ...item,
    titulo,
    subtitulo,
    etiquetaEstado: obtenerEtiquetaEstado(item),
    esPendiente,
    esFacturaCompleta,
    alertasDuplicado: detectarAlertasDuplicado(item, movimientos),
  };
};

export const construirGruposMovimientos = (parametros: {
  movimientos: MovimientoDB[];
  proyectos: ProyectoDB[];
  rol: RolUsuario;
  trabajadorActual: string;
  agruparPor: ModoAgrupacion;
  modoFiltro: ModoFiltroOmnibar;
  valorFiltro: string;
  filtroEstado: FiltroEstadoOmnibar;
}): GrupoVista[] => {
  const { movimientos, proyectos, rol, trabajadorActual, agruparPor, modoFiltro, valorFiltro, filtroEstado } = parametros;
  let lista = rol === 'manager' ? [...movimientos] : movimientos.filter((m) => m.persona === trabajadorActual);
  lista = lista.filter((movimiento) => movimiento.tipo !== 'transfer');

  if (filtroEstado === 'pending') lista = lista.filter(verificarEsPendiente);
  else if (filtroEstado === 'done') lista = lista.filter(verificarEsFacturaCompleta);
  else if (filtroEstado === 'none') lista = lista.filter((m) => m.tipo === 'expense' && m.facturaEstado === 'none');

  if (modoFiltro === 'date' && valorFiltro) {
    lista = lista.filter((m) => m.fecha === valorFiltro);
  } else if (modoFiltro === 'project' && valorFiltro.trim()) {
    const q = valorFiltro.trim().toLowerCase();
    lista = lista.filter((m) => m.proyecto.toLowerCase().includes(q) || m.categoria.toLowerCase().includes(q) || m.descripcion.toLowerCase().includes(q) || m.proveedor.toLowerCase().includes(q));
  }
  if (!lista.length) return [];

  const claveGrupo = agruparPor === 'project' ? 'proyecto' : 'fecha';
  const claveSubgrupo = agruparPor === 'project' ? 'fecha' : 'proyecto';
  const valoresGrupo = [...new Set(lista.map((m) => m[claveGrupo]))].sort((a, b) => b.localeCompare(a));

  return valoresGrupo.map((gValor) => {
    const itemsGrupo = lista.filter((m) => m[claveGrupo] === gValor);
    const totalIngresos = itemsGrupo.filter((m) => m.tipo === 'income').reduce((acc, m) => acc + Number(m.monto), 0);
    const totalEgresos = itemsGrupo.filter((m) => m.tipo === 'expense').reduce((acc, m) => acc + Number(m.monto), 0);
    const metaProyecto = claveGrupo === 'proyecto' ? proyectos.find((p) => p.nombre === gValor) : undefined;
    const etiquetaConteo = `${itemsGrupo.length} ${itemsGrupo.length === 1 ? 'movimiento' : 'movimientos'}`;
    const valoresSubgrupo = [...new Set(itemsGrupo.map((m) => m[claveSubgrupo]))].sort((a, b) => b.localeCompare(a));
    const subgrupos: SubgrupoVista[] = valoresSubgrupo.map((sgValor) => {
      const items = itemsGrupo.filter((m) => m[claveSubgrupo] === sgValor).map((movimiento) => transformarMovimientoParaVista(movimiento, movimientos));
      return {
        clave: sgValor,
        titulo: claveSubgrupo === 'fecha' ? formatearFechaHumana(sgValor) : sgValor,
        proyectoPreset: agruparPor === 'project' ? gValor : sgValor,
        fechaPreset: agruparPor === 'date' ? gValor : sgValor,
        items,
      };
    });
    return {
      clave: gValor,
      titulo: claveGrupo === 'fecha' ? formatearFechaHumana(gValor) : gValor,
      subtitulo: metaProyecto ? `${metaProyecto.cliente} · ${etiquetaConteo}` : etiquetaConteo,
      totalIngresos,
      totalEgresos,
      subgrupos,
    };
  });
};

export const calcularSaldosEquipo = (
  movimientos: MovimientoDB[],
  trabajadores: string[],
  tarjetas: TarjetaDB[] = [],
  usuarios: UsuarioDB[] = []
): SaldoTrabajadorVista[] => trabajadores.map((nombre) => {
  const usuarioId = usuarios.find((usuario) => usuario.nombre === nombre)?.id || '';
  const idsTarjetas = new Set(tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioId).map((tarjeta) => tarjeta.id));
  const propios = movimientos.filter((movimiento) =>
    (movimiento.tipo === 'income' && idsTarjetas.has(movimiento.tarjetaId || '')) ||
    (movimiento.tipo === 'expense' && (idsTarjetas.has(movimiento.tarjetaId || '') || (!movimiento.tarjetaId && movimiento.persona === nombre))) ||
    (movimiento.tipo === 'transfer' && (idsTarjetas.has(movimiento.tarjetaId || '') || idsTarjetas.has(movimiento.tarjetaDestinoId || '')))
  );
  const totalIngresos = propios.filter((m) =>
    (m.tipo === 'income' && idsTarjetas.has(m.tarjetaId || '')) ||
    (m.tipo === 'transfer' && idsTarjetas.has(m.tarjetaDestinoId || ''))
  ).reduce((acc, m) => acc + Number(m.monto), 0);
  const totalEgresos = propios.filter((m) =>
    (m.tipo === 'expense' && (idsTarjetas.has(m.tarjetaId || '') || (!m.tarjetaId && m.persona === nombre))) ||
    (m.tipo === 'transfer' && idsTarjetas.has(m.tarjetaId || ''))
  ).reduce((acc, m) => acc + Number(m.monto), 0);
  return {
    usuarioId,
    nombre,
    iniciales: nombre.slice(0, 2).toUpperCase(),
    cantidadMovimientos: propios.length,
    totalIngresos,
    totalEgresos,
    saldo: totalIngresos - totalEgresos,
  };
});
