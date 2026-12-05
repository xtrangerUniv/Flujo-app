import React, { useMemo, useState } from 'react';
import { Box, IconButton, Popover, Stack, Tooltip, Typography } from '@mui/material';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from './movimientoStore';
import { verificarEsPendiente } from './movimientoService';
import { useUi } from '../common/useUi';

const diasSemana = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const crearFechaIso = (fecha: Date): string =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

export const CalendarioGastos: React.FC = () => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const trabajadorActual = useConfigStore((state) => state.trabajadorActual);
  const movimientos = useMovimientosStore((state) => state.movimientos);
  const { modoFiltro, valorFiltro, seleccionarFechaOmnibar } = useUi();
  const [ancla, setAncla] = useState<HTMLElement | null>(null);
  const [mesNavegado, setMesNavegado] = useState(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });
  const [fechaBaseMes, setFechaBaseMes] = useState('');

  const fechaSeleccionada = modoFiltro === 'date' ? valorFiltro : '';
  const [yearSeleccionado, monthSeleccionado] = fechaSeleccionada.split('-').map(Number);
  const mesVisible = fechaSeleccionada && fechaSeleccionada !== fechaBaseMes && yearSeleccionado && monthSeleccionado
    ? new Date(yearSeleccionado, monthSeleccionado - 1, 1)
    : mesNavegado;
  const yearVisible = mesVisible.getFullYear();
  const monthVisible = mesVisible.getMonth();
  const tituloMes = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric' }).format(mesVisible);

  const gastosVisibles = useMemo(() => movimientos.filter((movimiento) =>
    movimiento.tipo === 'expense' &&
    (rolActual === 'manager' || movimiento.persona === trabajadorActual)
  ), [movimientos, rolActual, trabajadorActual]);
  const fechasPendientes = useMemo(() => new Set(
    gastosVisibles.filter(verificarEsPendiente).map((movimiento) => movimiento.fecha)
  ), [gastosVisibles]);
  const fechasNormales = useMemo(() => new Set(
    gastosVisibles.filter((movimiento) => !verificarEsPendiente(movimiento)).map((movimiento) => movimiento.fecha)
  ), [gastosVisibles]);

  const dias = useMemo(() => {
    const primerDia = new Date(yearVisible, monthVisible, 1);
    const desplazamiento = (primerDia.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => {
      const fecha = new Date(yearVisible, monthVisible, index - desplazamiento + 1);
      return { fecha, iso: crearFechaIso(fecha), enMes: fecha.getMonth() === monthVisible };
    });
  }, [yearVisible, monthVisible]);

  const moverMes = (cantidad: number) => {
    setMesNavegado(new Date(mesVisible.getFullYear(), mesVisible.getMonth() + cantidad, 1));
    setFechaBaseMes(fechaSeleccionada);
  };

  return (
    <>
      <Tooltip title="Seleccionar fecha">
        <IconButton
          aria-label="Abrir calendario"
          size="small"
          onClick={(event) => setAncla(event.currentTarget)}
          sx={{
            width: 34,
            height: 34,
            borderRadius: 1,
            bgcolor: fechaSeleccionada ? (theme) => `${theme.palette.primary.main}1F` : 'transparent',
            color: fechaSeleccionada ? 'primary.main' : 'text.secondary',
            '&:hover': { bgcolor: (theme) => `${theme.palette.primary.main}1F`, color: 'primary.main' },
          }}
        >
          <Calendar size={18} />
        </IconButton>
      </Tooltip>
      <Popover
        open={Boolean(ancla)}
        anchorEl={ancla}
        onClose={() => setAncla(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 0.75, width: 286, p: 1.25, borderRadius: 1.5 } } }}
      >
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
          <Stack direction="row" spacing={0.1} sx={{ alignItems: 'center', flexShrink: 0 }}>
            <IconButton aria-label="Mes anterior" size="small" onClick={() => moverMes(-1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <Typography variant="caption" sx={{ minWidth: 104, textAlign: 'center', fontWeight: 700 }}>
              {tituloMes.charAt(0).toLocaleUpperCase('es-EC') + tituloMes.slice(1)}
            </Typography>
            <IconButton aria-label="Mes siguiente" size="small" onClick={() => moverMes(1)}>
              <ChevronRight size={16} />
            </IconButton>
          </Stack>
          <Stack direction="column" spacing={0.15} sx={{ alignItems: 'flex-start', flexShrink: 0 }}>
            <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'warning.main', flexShrink: 0 }} />
              <Typography variant="caption" color="text.secondary">Pendiente</Typography>
            </Stack>
            <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center' }}>
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0 }} />
              <Typography variant="caption" color="text.secondary">Registrado</Typography>
            </Stack>
          </Stack>
        </Stack>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 0.2 }}>
          {diasSemana.map((dia, index) => (
            <Typography key={`${dia}-${index}`} variant="caption" color="text.secondary" sx={{ py: 0.3, textAlign: 'center', fontWeight: 700 }}>
              {dia}
            </Typography>
          ))}
          {dias.map(({ fecha, iso, enMes }) => {
            const seleccionado = fechaSeleccionada === iso;
            const pendiente = fechasPendientes.has(iso);
            const normal = fechasNormales.has(iso);
            const descripcionDia = [
              pendiente && 'gastos pendientes',
              normal && 'gastos registrados',
            ].filter(Boolean).join(' y ');
            return (
              <Box
                key={iso}
                component="button"
                type="button"
                aria-label={`${fecha.toLocaleDateString('es-EC')}${descripcionDia ? `, ${descripcionDia}` : ''}`}
                aria-pressed={seleccionado}
                onClick={() => {
                  setMesNavegado(new Date(fecha.getFullYear(), fecha.getMonth(), 1));
                  setFechaBaseMes(iso);
                  seleccionarFechaOmnibar(iso);
                  setAncla(null);
                }}
                sx={{
                  position: 'relative',
                  minWidth: 0,
                  minHeight: 31,
                  border: 0,
                  borderRadius: 1,
                  bgcolor: seleccionado ? 'primary.main' : 'transparent',
                  color: seleccionado ? 'primary.contrastText' : enMes ? 'text.primary' : 'text.disabled',
                  cursor: 'pointer',
                  font: 'inherit',
                  '&:hover': { bgcolor: seleccionado ? 'primary.dark' : 'action.hover' },
                  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 1 },
                }}
              >
                <Typography component="span" variant="caption" sx={{ fontWeight: seleccionado ? 700 : 500 }}>
                  {fecha.getDate()}
                </Typography>
                {(pendiente || normal) && (
                  <Stack
                    direction="row"
                    spacing={0.3}
                    aria-hidden="true"
                    sx={{ position: 'absolute', bottom: 3, left: '50%', transform: 'translateX(-50%)' }}
                  >
                    {pendiente && <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: seleccionado ? 'primary.contrastText' : 'warning.main' }} />}
                    {normal && <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: seleccionado ? 'primary.contrastText' : 'primary.main' }} />}
                  </Stack>
                )}
              </Box>
            );
          })}
        </Box>
      </Popover>
    </>
  );
};
