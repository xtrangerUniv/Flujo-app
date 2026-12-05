import { createContext } from 'react';
import type { PaletteMode, Theme } from '@mui/material/styles';
import type { FiltroEstadoOmnibar, ModoAgrupacion, ModoFiltroOmnibar } from '../movimientos/movimientoVista';

export type VistaApp = 'GASTOS' | 'MOVIMIENTOS' | 'PROYECTOS' | 'SALDOS_EQUIPO' | 'USUARIOS' | 'PROVEEDORES';

export interface UiContextValue {
  cargando: boolean;
  setCargando: (value: boolean) => void;
  modo: PaletteMode;
  tema: Theme;
  vistaActual: VistaApp;
  cambiarVista: (vista: VistaApp) => void;
  alternarModoTema: () => void;
  textoOmnibar: string;
  fechaSelectorOmnibar: string;
  agruparPor: ModoAgrupacion;
  modoFiltro: ModoFiltroOmnibar;
  valorFiltro: string;
  filtroEstado: FiltroEstadoOmnibar;
  actualizarTextoOmnibar: (texto: string) => void;
  seleccionarProyectoOmnibar: (proyecto: string) => void;
  seleccionarFechaOmnibar: (fecha: string) => void;
  limpiarOmnibar: () => void;
  cambiarFiltroEstado: (estado: FiltroEstadoOmnibar) => void;
  modalAbierto: boolean;
  idEditando: string | null;
  proyectoPreseleccionado: string;
  fechaPreseleccionada: string;
  abrirModalMovimiento: (id?: string | null, proyecto?: string, fecha?: string) => void;
  cerrarModalMovimiento: () => void;
  fotoAmpliadaUrl: string | null;
  abrirFotoAmpliada: (url: string) => void;
  cerrarFotoAmpliada: () => void;
  mensajeToast: string | null;
  mostrarToast: (mensaje: string) => void;
  ocultarToast: () => void;
  solicitudNavegacionGasto: { id: string; proyecto: string; token: number } | null;
  solicitarNavegacionAGasto: (id: string, proyecto: string) => void;
  limpiarSolicitudNavegacion: () => void;
  gastoResaltadoId: string | null;
  resaltarGasto: (id: string | null) => void;
  tarjetaMovimientoId: string;
  seleccionarTarjetaMovimiento: (id: string) => void;
}

export const UiContext = createContext<UiContextValue | null>(null);
