import React, { useRef, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  CircleCheck,
  CircleDot,
  Clock3,
  FolderPlus,
  FileSpreadsheet,
  Search,
  TrendingDown,
  TrendingUp,
  Trash2,
  X,
} from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from '../movimientos/movimientoStore';
import { useProyectosStore } from './proyectoStore';
import { useUi } from '../common/useUi';
import type { ProyectoDB } from '../common/flujoDb';
import { calcularDiasRestantes, calcularResumenFinancieroProyecto, normalizarTexto } from './proyectoService';
import { formatearMoneda, formatearFechaCorta } from '../common/formato';
import { parsearFechaOmnibar } from '../common/fecha';

interface DialogoProyectoProps {
  proyecto: ProyectoDB | null;
  tieneMovimientos: boolean;
  onClose: () => void;
}

const DialogoProyecto: React.FC<DialogoProyectoProps> = ({ proyecto, tieneMovimientos, onClose }) => {
  const guardarProyecto = useProyectosStore((state) => state.guardar);
  const eliminarProyecto = useProyectosStore((state) => state.eliminar);
  const rolActual = useConfigStore((state) => state.rolActual);
  const { mostrarToast } = useUi();
  const fechaInicioInicial = proyecto?.fechaInicio ? formatearFechaCorta(proyecto.fechaInicio) : '';
  const fechaLimiteInicial = proyecto?.fechaLimite ? formatearFechaCorta(proyecto.fechaLimite) : '';
  const [nombre, setNombre] = useState(proyecto?.nombre || '');
  const [cliente, setCliente] = useState(proyecto?.cliente || '');
  const [finalizado, setFinalizado] = useState(proyecto?.finalizado || false);
  const [fechaInicio, setFechaInicio] = useState(fechaInicioInicial);
  const [fechaLimite, setFechaLimite] = useState(fechaLimiteInicial);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const inicial = JSON.stringify({ nombre: proyecto?.nombre || '', cliente: proyecto?.cliente || '', finalizado: proyecto?.finalizado || false, fechaInicio: fechaInicioInicial, fechaLimite: fechaLimiteInicial });
  const cambios = inicial !== JSON.stringify({ nombre, cliente, finalizado, fechaInicio, fechaLimite });

  const cerrar = () => cambios ? setConfirmarSalir(true) : onClose();

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (guardando) return;
    if ((fechaInicio.trim() && !parsearFechaOmnibar(fechaInicio)) || (fechaLimite.trim() && !parsearFechaOmnibar(fechaLimite))) {
      mostrarToast('Revisa las fechas. Usa el formato DD/MM/AA.');
      return;
    }
    setGuardando(true);
    try {
      await guardarProyecto({
        id: proyecto?.id,
        nombre,
        cliente,
        finalizado,
        fechaInicio: parsearFechaOmnibar(fechaInicio) || '',
        fechaLimite: parsearFechaOmnibar(fechaLimite) || '',
      }, rolActual);
      mostrarToast(proyecto ? 'Proyecto actualizado.' : 'Proyecto creado.');
      onClose();
    } catch (error) {
      const codigo = error instanceof Error ? error.message : '';
      mostrarToast(codigo === 'PROYECTO_NOMBRE_DUPLICADO'
        ? 'Ya hay un proyecto con ese nombre.'
        : codigo === 'PROYECTO_DATOS_REQUERIDOS'
          ? 'Completa el nombre y el cliente.'
          : codigo === 'FECHA_INICIO_INVALIDA' || codigo === 'FECHA_LIMITE_INVALIDA'
            ? 'Revisa las fechas ingresadas.'
            : 'No se pudo guardar el proyecto.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!proyecto || eliminando) return;
    setEliminando(true);
    try {
      await eliminarProyecto(proyecto.id, rolActual);
      mostrarToast('Proyecto eliminado.');
      onClose();
    } catch {
      mostrarToast('No se puede eliminar un proyecto con movimientos.');
    } finally {
      setEliminando(false);
    }
  };

  return (
    <>
      <Dialog open onClose={guardando || eliminando ? undefined : cerrar} fullWidth maxWidth="xs">
        <form onSubmit={guardar}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            {proyecto ? 'Proyecto' : 'Nuevo proyecto'}
            <IconButton aria-label="Cerrar" onClick={cerrar} size="small" disabled={guardando || eliminando}><X size={19} /></IconButton>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={1.75} sx={{ pt: 1 }}>
              <TextField required autoFocus size="small" label="Nombre" value={nombre} onChange={(event) => setNombre(event.target.value)} />
              <TextField required size="small" label="Cliente" value={cliente} onChange={(event) => setCliente(event.target.value)} />
              <TextField
                size="small"
                label="Fecha de inicio"
                placeholder="DD/MM/AA"
                value={fechaInicio}
                onChange={(event) => setFechaInicio(event.target.value)}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
              <TextField
                size="small"
                label="Fecha prevista a terminar"
                placeholder="DD/MM/AA"
                value={fechaLimite}
                onChange={(event) => setFechaLimite(event.target.value)}
                slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              />
              {proyecto && (
                <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">{proyecto.fechaCreacion ? `Registrado ${formatearFechaCorta(proyecto.fechaCreacion.slice(0, 10))}` : 'Registrado antes del seguimiento de fechas'}</Typography>
                  <Button
                    size="small"
                    color={finalizado ? 'success' : 'inherit'}
                    startIcon={finalizado ? <CircleCheck size={16} /> : <CircleDot size={16} />}
                    onClick={() => setFinalizado((value) => !value)}
                    disabled={guardando}
                  >
                    {finalizado ? 'Terminado' : 'Marcar terminado'}
                  </Button>
                </Stack>
              )}
              {proyecto && tieneMovimientos && (
                <Typography variant="caption" color="text.secondary">El historial impide eliminar este proyecto.</Typography>
              )}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            {proyecto && !tieneMovimientos && <Button color="error" startIcon={eliminando ? <CircularProgress size={16} color="inherit" /> : <Trash2 size={16} />} onClick={() => setConfirmarEliminar(true)} sx={{ mr: 'auto' }} disabled={guardando || eliminando}>Eliminar</Button>}
            <Button color="inherit" onClick={cerrar} disabled={guardando || eliminando}>Cerrar</Button>
            {cambios && <Button type="submit" variant="contained" disabled={guardando}>{guardando ? <CircularProgress size={20} color="inherit" /> : 'Guardar'}</Button>}
          </DialogActions>
        </form>
      </Dialog>
      <Dialog open={confirmarSalir} onClose={() => setConfirmarSalir(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Cambios sin guardar</DialogTitle>
        <DialogContent><Typography variant="body2" color="text.secondary">¿Salir y descartar los cambios?</Typography></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmarSalir(false)}>Seguir editando</Button>
          <Button color="error" onClick={onClose}>Salir sin guardar</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={confirmarEliminar} onClose={eliminando ? undefined : () => setConfirmarEliminar(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Eliminar proyecto</DialogTitle>
        <DialogContent><Typography variant="body2" color="text.secondary">El proyecto se elimina permanentemente si no tiene movimientos asociados.</Typography></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmarEliminar(false)} disabled={eliminando}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={eliminar} disabled={eliminando}>{eliminando ? <CircularProgress size={20} color="inherit" /> : 'Eliminar'}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

const Metrica: React.FC<{
  etiqueta: string;
  valor: number;
  Icono: React.ElementType;
  color: string;
}> = ({ etiqueta, valor, Icono, color }) => (
  <Tooltip title={etiqueta}>
    <Stack direction="row" spacing={0.35} sx={{ alignItems: 'center', color, whiteSpace: 'nowrap' }}>
      <Icono size={14} />
      <Typography variant="caption" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{formatearMoneda(valor)}</Typography>
    </Stack>
  </Tooltip>
);

export const ProyectosView: React.FC = () => {
  const proyectos = useProyectosStore((state) => state.proyectos);
  const importarProyectos = useProyectosStore((state) => state.importar);
  const movimientos = useMovimientosStore((state) => state.movimientos);
  const rolActual = useConfigStore((state) => state.rolActual);
  const { mostrarToast } = useUi();
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<'active' | 'completed' | 'all'>('active');
  const [proyectoSeleccionado, setProyectoSeleccionado] = useState<ProyectoDB | null>(null);
  const [crearAbierto, setCrearAbierto] = useState(false);
  const [importando, setImportando] = useState(false);
  const [guiaImportacionAbierta, setGuiaImportacionAbierta] = useState(false);
  const archivoExcelRef = useRef<HTMLInputElement | null>(null);

  const manejarImportacionExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = event.target.files?.[0];
    event.target.value = '';
    if (!archivo) return;
    setGuiaImportacionAbierta(true);
    setImportando(true);
    try {
      const { leerProyectosExcel } = await import('./proyectoImportService');
      const lectura = await leerProyectosExcel(archivo);
      if (!lectura.proyectos.length) {
        setGuiaImportacionAbierta(false);
        mostrarToast('No se encontraron proyectos válidos en el Excel.');
        return;
      }
      const resultado = await importarProyectos(lectura.proyectos, rolActual);
      setGuiaImportacionAbierta(false);
      mostrarToast(
        `Proyectos importados: ${resultado.creados}. Duplicados omitidos: ${resultado.duplicados}. Filas inválidas: ${lectura.filasInvalidas}.`
      );
    } catch (error) {
      setGuiaImportacionAbierta(false);
      console.error('No se pudieron importar los proyectos:', error);
      const codigo = error instanceof Error ? error.message : '';
      mostrarToast(codigo.startsWith('EXCEL_')
        ? 'No se pudo leer el Excel. Revisa que tenga encabezados y formato .xlsx.'
        : 'No se pudieron importar los proyectos. Inténtalo nuevamente.');
    } finally {
      setGuiaImportacionAbierta(false);
      setImportando(false);
    }
  };

  const abrirImportacionExcel = () => {
    setGuiaImportacionAbierta(true);
    archivoExcelRef.current?.click();
  };

  const consulta = normalizarTexto(busqueda);
  const visibles = proyectos.filter((proyecto) => {
    const coincideEstado = filtro === 'all' || (filtro === 'active' && !proyecto.finalizado) || (filtro === 'completed' && proyecto.finalizado);
    return coincideEstado && (!consulta || normalizarTexto(proyecto.nombre).includes(consulta) || normalizarTexto(proyecto.cliente).includes(consulta));
  });
  const clientes = [...new Set(visibles.map((proyecto) => proyecto.cliente))].sort((a, b) => a.localeCompare(b));

  return (
    <Stack spacing={1.5}>
      <Paper elevation={0} sx={{ p: 0.75, mb: 1 }}>
        <input
          ref={archivoExcelRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={manejarImportacionExcel}
          hidden
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0, flex: 1 }}>
            <Search size={18} style={{ marginInlineStart: 8, flexShrink: 0 }} />
            <TextField
              fullWidth
              size="small"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Buscar proyecto o cliente"
              variant="standard"
              slotProps={{ input: { disableUnderline: true, endAdornment: busqueda && <InputAdornment position="end"><IconButton size="small" aria-label="Limpiar búsqueda" onClick={() => setBusqueda('')}><X size={15} /></IconButton></InputAdornment> } }}
            />
          </Stack>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', width: { xs: '100%', sm: 'auto' } }}>
            <Select size="small" value={filtro} onChange={(event) => setFiltro(event.target.value as typeof filtro)} sx={{ minWidth: 120, flex: { xs: 1, sm: 'initial' } }}>
              <MenuItem value="active">Activos</MenuItem>
              <MenuItem value="completed">Terminados</MenuItem>
              <MenuItem value="all">Todos</MenuItem>
            </Select>
            <Tooltip title="Importar .xlsx: Proyecto, Cliente, Fecha de inicio y Fecha prevista a terminar">
              <span>
                <IconButton
                  aria-label="Importar proyectos desde Excel"
                  color="primary"
                  onClick={abrirImportacionExcel}
                  disabled={importando}
                  sx={{ flexShrink: 0 }}
                >
                  {importando ? <CircularProgress size={19} color="inherit" /> : <FileSpreadsheet size={19} />}
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Nuevo proyecto">
              <IconButton aria-label="Nuevo proyecto" color="primary" onClick={() => setCrearAbierto(true)} sx={{ flexShrink: 0 }}>
                <FolderPlus size={19} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Paper>

      {clientes.length === 0 ? (
        <Paper elevation={0} sx={{ py: 5, textAlign: 'center' }}><Typography variant="body2" color="text.secondary">No hay resultados.</Typography></Paper>
      ) : clientes.map((cliente) => (
        <Box key={cliente}>
          <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>{cliente}</Typography>
          <Stack spacing={0.75}>
            {visibles.filter((proyecto) => proyecto.cliente === cliente).map((proyecto) => {
              const resumen = calcularResumenFinancieroProyecto(proyecto, movimientos);
              const dias = proyecto.finalizado || !proyecto.fechaLimite ? null : calcularDiasRestantes(proyecto.fechaLimite);
              const vencido = dias !== null && dias < 0;
              return (
                <Paper
                  key={proyecto.id}
                  component="button"
                  type="button"
                  onClick={() => setProyectoSeleccionado(proyecto)}
                  elevation={0}
                  sx={{
                    width: '100%',
                    p: 1.35,
                    textAlign: 'left',
                    color: 'inherit',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s',
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <Stack spacing={0.9}>
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', minWidth: 0 }}>
                      <Typography variant="body2" sx={{ flex: 1, minWidth: 0, fontWeight: 700, overflowWrap: 'anywhere' }}>{proyecto.nombre}</Typography>
                      {filtro === 'all' && (
                        <Tooltip title={proyecto.finalizado ? 'Terminado' : 'Activo'}>
                          {proyecto.finalizado ? <CircleCheck size={16} color="#64748b" /> : <CircleDot size={16} color="#187a5b" />}
                        </Tooltip>
                      )}
                      {dias !== null && (
                        <Tooltip title={vencido ? 'Fecha límite vencida' : 'Días hasta fecha límite'}>
                          <Stack direction="row" spacing={0.35} sx={{ alignItems: 'center', color: vencido ? 'error.main' : dias <= 7 ? 'warning.main' : 'text.secondary', whiteSpace: 'nowrap' }}>
                            {vencido ? <CircleAlert size={15} /> : <Clock3 size={15} />}
                            <Typography variant="caption" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{dias}d</Typography>
                          </Stack>
                        </Tooltip>
                      )}
                    </Stack>
                    {(proyecto.fechaInicio || proyecto.fechaLimite) && (
                      <Typography variant="caption" color="text.secondary">
                        {proyecto.fechaInicio && `Inicio ${formatearFechaCorta(proyecto.fechaInicio)}`}
                        {proyecto.fechaInicio && proyecto.fechaLimite && ' · '}
                        {proyecto.fechaLimite && `Previsto ${formatearFechaCorta(proyecto.fechaLimite)}`}
                      </Typography>
                    )}
                    <Stack direction="row" spacing={{ xs: 1, sm: 2 }} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                      <Metrica etiqueta="Ingresos" valor={resumen.ingresos} Icono={ArrowDownLeft} color="success.main" />
                      <Metrica etiqueta="Egresos" valor={resumen.egresos} Icono={ArrowUpRight} color="secondary.main" />
                      <Metrica etiqueta={resumen.resultado < 0 ? 'Pérdida' : 'Ganancia'} valor={resumen.resultado} Icono={resumen.resultado < 0 ? TrendingDown : TrendingUp} color={resumen.resultado < 0 ? 'error.main' : 'text.primary'} />
                    </Stack>
                  </Stack>
                </Paper>
              );
            })}
          </Stack>
        </Box>
      ))}

      {crearAbierto && <DialogoProyecto key="crear-proyecto" proyecto={null} tieneMovimientos={false} onClose={() => setCrearAbierto(false)} />}
      {proyectoSeleccionado && <DialogoProyecto key={proyectoSeleccionado.id} proyecto={proyectoSeleccionado} tieneMovimientos={movimientos.some((movimiento) => movimiento.proyecto === proyectoSeleccionado.nombre)} onClose={() => setProyectoSeleccionado(null)} />}
      <Snackbar
        open={guiaImportacionAbierta}
        autoHideDuration={10000}
        onClose={() => setGuiaImportacionAbierta(false)}
        message="Ingrese los proyectos en este orden: Nombre del proyecto, Cliente, Fecha de inicio, Fecha prevista a terminar, Estado (opcional). La primera fila debe contener los encabezados."
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Stack>
  );
};