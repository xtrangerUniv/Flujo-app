import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createTheme, alpha } from '@mui/material/styles';
import type { PaletteMode, Theme } from '@mui/material/styles';
import { parsearFechaOmnibar } from './fecha';
import { formatearFechaHumana } from './formato';
import { UiContext, type UiContextValue, type VistaApp } from './uiContext';
import type { FiltroEstadoOmnibar, ModoAgrupacion, ModoFiltroOmnibar } from '../movimientos/movimientoVista';

const crearTema = (modo: PaletteMode, colorPrimario = '#187a5b'): Theme => createTheme({
  palette: {
    mode: modo,
    primary: { main: colorPrimario },
    secondary: { main: '#dc8a35' },
    success: { main: colorPrimario },
    warning: { main: '#dc8a35' },
    error: { main: '#e53e3e' },
    background: { default: modo === 'dark' ? '#0b1116' : '#f4f5f7', paper: modo === 'dark' ? '#131c24' : '#ffffff' },
    text: { primary: modo === 'dark' ? '#f1f5f9' : '#182522', secondary: modo === 'dark' ? '#94a3b8' : '#64748b' },
    divider: modo === 'dark' ? 'rgba(255, 255, 255, 0.09)' : '#e2e8f0',
  },
  shape: { borderRadius: 12 },
  typography: { fontFamily: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', button: { textTransform: 'none', fontWeight: 600 } },
  components: {
    MuiPaper: { styleOverrides: { root: ({ theme }) => ({ backgroundImage: 'none', border: `1px solid ${theme.palette.divider}`, borderRadius: '12px' }) } },
    MuiButton: { styleOverrides: { root: { borderRadius: '8px', fontWeight: 600, boxShadow: 'none', '&:hover': { boxShadow: 'none' } } } },
    MuiChip: { styleOverrides: { root: { borderRadius: '6px', fontWeight: 600 } } },
    MuiOutlinedInput: { styleOverrides: { root: ({ theme }) => ({ borderRadius: '9px', '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.primary.main, borderWidth: '1.5px', boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.15)}` } }) } },
  },
});

const CLAVE_MODO_TEMA = 'flujo_skc_modo_tema';

const leerModoTema = (): PaletteMode => {
  try {
    return localStorage.getItem(CLAVE_MODO_TEMA) === 'dark' ? 'dark' : 'light';
  } catch (error) {
    console.error('No se pudo leer la preferencia de tema:', error);
    return 'light';
  }
};

export const UiProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [cargando, setCargando] = useState(false);
  const [modo, setModo] = useState<PaletteMode>(leerModoTema);
  const tema = useMemo(() => crearTema(modo), [modo]);
  const [vistaActual, cambiarVista] = useState<VistaApp>('GASTOS');
  const [textoOmnibar, setTextoOmnibar] = useState('');
  const [fechaSelectorOmnibar, setFechaSelectorOmnibar] = useState('');
  const [agruparPor, setAgruparPor] = useState<ModoAgrupacion>('project');
  const [modoFiltro, setModoFiltro] = useState<ModoFiltroOmnibar>(null);
  const [valorFiltro, setValorFiltro] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstadoOmnibar>('all');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [idEditando, setIdEditando] = useState<string | null>(null);
  const [proyectoPreseleccionado, setProyectoPreseleccionado] = useState('');
  const [fechaPreseleccionada, setFechaPreseleccionada] = useState('');
  const [fotoAmpliadaUrl, setFotoAmpliadaUrl] = useState<string | null>(null);
  const [mensajeToast, setMensajeToast] = useState<string | null>(null);
  const [solicitudNavegacionGasto, setSolicitudNavegacionGasto] = useState<UiContextValue['solicitudNavegacionGasto']>(null);
  const [gastoResaltadoId, setGastoResaltadoId] = useState<string | null>(null);
  const [tarjetaMovimientoId, seleccionarTarjetaMovimiento] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE_MODO_TEMA, modo);
    } catch (error) {
      console.error('No se pudo guardar la preferencia de tema:', error);
    }
  }, [modo]);

  const alternarModoTema = useCallback(() => {
    setModo((actual) => {
      return actual === 'light' ? 'dark' : 'light';
    });
  }, []);
  const actualizarTextoOmnibar = useCallback((texto: string) => {
    setTextoOmnibar(texto);
    if (!texto.trim()) {
      setFechaSelectorOmnibar(''); setModoFiltro(null); setValorFiltro(''); setAgruparPor('project'); return;
    }
    const fecha = parsearFechaOmnibar(texto);
    if (fecha) {
      setFechaSelectorOmnibar(fecha); setModoFiltro('date'); setValorFiltro(fecha); setAgruparPor('date'); return;
    }
    setFechaSelectorOmnibar(''); setModoFiltro('project'); setValorFiltro(texto.trim()); setAgruparPor('project');
  }, []);
  const seleccionarProyectoOmnibar = useCallback((proyecto: string) => {
    setTextoOmnibar(proyecto); setFechaSelectorOmnibar(''); setModoFiltro('project'); setValorFiltro(proyecto); setAgruparPor('project');
  }, []);
  const seleccionarFechaOmnibar = useCallback((fecha: string) => {
    if (!fecha) return;
    setTextoOmnibar(formatearFechaHumana(fecha)); setFechaSelectorOmnibar(fecha); setModoFiltro('date'); setValorFiltro(fecha); setAgruparPor('date');
  }, []);
  const limpiarOmnibar = useCallback(() => {
    setTextoOmnibar(''); setFechaSelectorOmnibar(''); setModoFiltro(null); setValorFiltro(''); setAgruparPor('project');
  }, []);
  const abrirModalMovimiento = useCallback((id: string | null = null, proyecto = '', fecha = '') => {
    setModalAbierto(true); setIdEditando(id); setProyectoPreseleccionado(proyecto); setFechaPreseleccionada(fecha);
  }, []);
  const cerrarModalMovimiento = useCallback(() => {
    setModalAbierto(false); setIdEditando(null); setProyectoPreseleccionado(''); setFechaPreseleccionada('');
  }, []);
  const mostrarToast = useCallback((mensaje: string) => setMensajeToast(mensaje), []);
  const ocultarToast = useCallback(() => setMensajeToast(null), []);
  const solicitarNavegacionAGasto = useCallback((id: string, proyecto: string) => {
    setSolicitudNavegacionGasto({ id, proyecto, token: Date.now() });
  }, []);
  const limpiarSolicitudNavegacion = useCallback(() => setSolicitudNavegacionGasto(null), []);

  const value = useMemo<UiContextValue>(() => ({
    cargando, setCargando,
    modo, tema, vistaActual, cambiarVista, alternarModoTema,
    textoOmnibar, fechaSelectorOmnibar, agruparPor, modoFiltro, valorFiltro, filtroEstado,
    actualizarTextoOmnibar, seleccionarProyectoOmnibar, seleccionarFechaOmnibar, limpiarOmnibar,
    cambiarFiltroEstado: setFiltroEstado,
    modalAbierto, idEditando, proyectoPreseleccionado, fechaPreseleccionada, abrirModalMovimiento, cerrarModalMovimiento,
    fotoAmpliadaUrl, abrirFotoAmpliada: setFotoAmpliadaUrl, cerrarFotoAmpliada: () => setFotoAmpliadaUrl(null),
    mensajeToast, mostrarToast, ocultarToast, solicitudNavegacionGasto, solicitarNavegacionAGasto, limpiarSolicitudNavegacion,
    gastoResaltadoId, resaltarGasto: setGastoResaltadoId,
    tarjetaMovimientoId, seleccionarTarjetaMovimiento,
  }), [cargando, modo, tema, vistaActual, alternarModoTema, textoOmnibar, fechaSelectorOmnibar, agruparPor, modoFiltro, valorFiltro, filtroEstado, actualizarTextoOmnibar, seleccionarProyectoOmnibar, seleccionarFechaOmnibar, limpiarOmnibar, modalAbierto, idEditando, proyectoPreseleccionado, fechaPreseleccionada, abrirModalMovimiento, cerrarModalMovimiento, fotoAmpliadaUrl, mensajeToast, mostrarToast, ocultarToast, solicitudNavegacionGasto, solicitarNavegacionAGasto, limpiarSolicitudNavegacion, gastoResaltadoId, tarjetaMovimientoId]);

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
};
