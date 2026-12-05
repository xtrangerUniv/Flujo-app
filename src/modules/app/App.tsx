import { useEffect, useState } from 'react';
import {
  ThemeProvider,
  CssBaseline,
  Box,
  Container,
  Tabs,
  Tab,
  Fab,
  Alert,
  Button,
  Snackbar,
  CircularProgress,
} from '@mui/material';
import { Plus, ArrowUpRight } from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from '../movimientos/movimientoStore';
import { useProyectosStore } from '../proyectos/proyectoStore';
import { useUsuariosStore } from '../usuarios/usuarioStore';
import { Topbar } from '../common/Topbar';
import { MovimientosView } from '../movimientos/MovimientosView';
import { SaldosEquipoView } from '../movimientos/SaldosEquipoView';
import { ModalMovimiento } from '../movimientos/ModalMovimiento';
import { VisorFotoModal } from '../movimientos/VisorFotoModal';
import { TransferenciaModal } from '../movimientos/TransferenciaModal';
import { LoginView } from '../usuarios/LoginView';
import { UsuariosView } from '../usuarios/UsuariosView';
import { MovimientosGeneralesView } from '../movimientos/MovimientosGeneralesView';
import { ProyectosView } from '../proyectos/ProyectosView';
import { ProveedoresView } from '../proveedores/ProveedoresView';
import { useUi } from '../common/useUi';
import type { VistaApp } from '../common/uiContext';

function App() {
  const rolActual = useConfigStore((state) => state.rolActual);
  const usuarioActualId = useConfigStore((state) => state.usuarioActualId);
  const autenticado = useConfigStore((state) => state.autenticado);
  const cerrarSesion = useConfigStore((state) => state.cerrarSesion);
  const {
    cargando, setCargando, tema, vistaActual, cambiarVista, mensajeToast, ocultarToast,
    abrirModalMovimiento, solicitudNavegacionGasto, limpiarSolicitudNavegacion,
    seleccionarProyectoOmnibar, cambiarFiltroEstado, resaltarGasto,
  } = useUi();
  const [transferenciaAbierta, setTransferenciaAbierta] = useState(false);
  const [destinatarioTransferenciaId, setDestinatarioTransferenciaId] = useState('');
  const [errorCarga, setErrorCarga] = useState(false);
  const [intentoCarga, setIntentoCarga] = useState(0);

  const inicializarDatos = useMovimientosStore((state) => state.inicializarDatos);
  const inicializarProyectos = useProyectosStore((state) => state.inicializar);
  const inicializarUsuarios = useUsuariosStore((state) => state.inicializar);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const { mostrarToast } = useUi();

  const abrirTransferenciaAUsuario = (usuarioId: string) => {
    if (usuarioId === usuarioActualId) {
      mostrarToast('Elige a otra persona para enviar dinero.');
      return;
    }
    const tarjeta = tarjetas.find((item) => item.usuarioId === usuarioId && item.activo);
    if (!tarjeta) {
      mostrarToast('Este usuario no tiene un medio activo para recibir dinero.');
      return;
    }
    setDestinatarioTransferenciaId(tarjeta.id);
    setTransferenciaAbierta(true);
  };

  const cerrarTransferencia = () => {
    setTransferenciaAbierta(false);
    setDestinatarioTransferenciaId('');
  };

  const mostrarAccionesPrincipales =
    vistaActual === 'SALDOS_EQUIPO' ||
    vistaActual === 'GASTOS' ||
    vistaActual === 'MOVIMIENTOS';

  useEffect(() => {
    let vigente = true;
    if (!autenticado) {
      return () => { vigente = false; };
    }

    Promise.all([inicializarDatos(), inicializarProyectos(), inicializarUsuarios()])
      .catch((error: unknown) => {
        console.error('No se pudieron cargar los datos de Supabase:', error);
        if (vigente) setErrorCarga(true);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });
    return () => { vigente = false; };
  }, [autenticado, intentoCarga, inicializarDatos, inicializarProyectos, inicializarUsuarios, setCargando]);

  useEffect(() => {
    if (!solicitudNavegacionGasto) return;
    cambiarVista('GASTOS');
    seleccionarProyectoOmnibar(solicitudNavegacionGasto.proyecto);
    cambiarFiltroEstado('all');
    resaltarGasto(solicitudNavegacionGasto.id);
    limpiarSolicitudNavegacion();
  }, [solicitudNavegacionGasto, cambiarVista, seleccionarProyectoOmnibar, cambiarFiltroEstado, resaltarGasto, limpiarSolicitudNavegacion]);

  return (
    <ThemeProvider theme={tema}>
      <CssBaseline />

      {cargando ? (
        <Box
          sx={{
            minHeight: '100vh',
            bgcolor: 'background.default',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CircularProgress size={40} color="primary" />
        </Box>
      ) : !autenticado ? (
        <LoginView onLoginStart={() => setErrorCarga(false)} />
      ) : errorCarga ? (
        <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', px: 2, bgcolor: 'background.default' }}>
          <Box sx={{ width: '100%', maxWidth: 480 }}>
            <Alert severity="error" action={
              <Button color="inherit" size="small" onClick={() => {
                setErrorCarga(false);
                setCargando(true);
                setIntentoCarga((valor) => valor + 1);
              }}>
                Reintentar
              </Button>
            }>
              No se pudieron cargar los datos de Supabase. Comprueba la conexión e inténtalo nuevamente.
            </Alert>
            <Button sx={{ mt: 1 }} onClick={cerrarSesion}>Volver al inicio de sesión</Button>
          </Box>
        </Box>
      ) : (
        <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: mostrarAccionesPrincipales ? 11 : 3 }}>
          <Topbar />

          <Container maxWidth="md" sx={{ maxWidth: '800px !important', pt: 3, px: 2.5 }}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2.75 }}>
              <Tabs
                value={vistaActual}
                onChange={(_, nuevaVista: VistaApp) => cambiarVista(nuevaVista)}
                variant="scrollable"
                scrollButtons="auto"
                textColor="primary"
                indicatorColor="primary"
                sx={{
                  minHeight: 42,
                  '& .MuiTab-root': { minHeight: 42, fontWeight: 600, fontSize: '0.88rem', px: 1, mr: 2 },
                }}
              >
                {rolActual === 'manager' && <Tab value="SALDOS_EQUIPO" label="Saldos del equipo" />}
                <Tab value="GASTOS" label="Gastos" />
                <Tab value="MOVIMIENTOS" label="Movimientos" />
                {rolActual === 'manager' && <Tab value="PROYECTOS" label="Proyectos" />}
                {rolActual === 'manager' && <Tab value="USUARIOS" label="Usuarios" />}
                {rolActual === 'manager' && <Tab value="PROVEEDORES" label="Proveedores" />}
              </Tabs>
            </Box>

            {vistaActual === 'GASTOS' && <MovimientosView />}
            {vistaActual === 'MOVIMIENTOS' && <MovimientosGeneralesView />}
            {vistaActual === 'PROYECTOS' && rolActual === 'manager' && <ProyectosView />}
            {vistaActual === 'SALDOS_EQUIPO' && <SaldosEquipoView onEnviarAUsuario={abrirTransferenciaAUsuario} />}
            {vistaActual === 'USUARIOS' && rolActual === 'manager' && <UsuariosView />}
            {vistaActual === 'PROVEEDORES' && rolActual === 'manager' && <ProveedoresView />}
          </Container>

          {mostrarAccionesPrincipales && (
            <>
              <Fab
                color="success"
                aria-label="Enviar dinero"
                onClick={() => { setDestinatarioTransferenciaId(''); setTransferenciaAbierta(true); }}
                sx={{ position: 'fixed', bottom: 88, right: 24, width: 52, height: 52, boxShadow: 3 }}
              >
                <ArrowUpRight size={22} strokeWidth={2.3} />
              </Fab>
              <Fab
                color="primary"
                aria-label="Nuevo gasto"
                onClick={() => abrirModalMovimiento()}
                sx={{
                  position: 'fixed',
                  bottom: 24,
                  right: 24,
                  width: 54,
                  height: 54,
                  boxShadow: 4,
                }}
              >
                <Plus size={24} strokeWidth={2.4} />
              </Fab>
            </>
          )}

          {/* Modales */}
          <ModalMovimiento />
          <TransferenciaModal key={destinatarioTransferenciaId || 'manual'} initialRecipientId={destinatarioTransferenciaId} open={transferenciaAbierta} onClose={cerrarTransferencia} />
          <VisorFotoModal />

          {/* Notificaciones */}
          <Snackbar
            open={Boolean(mensajeToast)}
            autoHideDuration={2600}
            onClose={ocultarToast}
            message={mensajeToast || ''}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
          />
        </Box>
      )}
    </ThemeProvider>
  );
}

export default App;