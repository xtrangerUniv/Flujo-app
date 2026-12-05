import React, { useState } from 'react';
import { Box, Button, IconButton, MenuItem, Paper, Select, Stack, Tooltip, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CircleAlert, FileSpreadsheet } from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from './movimientoStore';
import { useUsuariosStore } from '../usuarios/usuarioStore';
import { formatearMoneda, formatearFechaHumana } from '../common/formato';
import { CategoryIcon } from '../common/CategoryIcon';
import { useUi } from '../common/useUi';
import { detectarAlertasDuplicado } from './movimientoService';
import { obtenerTextoAlertaDuplicado } from './movimientoVista';
import { exportarMovimientosExcel } from './exportarMovimientos';

export const MovimientosGeneralesView: React.FC = () => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const usuarioActualId = useConfigStore((state) => state.usuarioActualId);
  const movimientos = useMovimientosStore((state) => state.movimientos);
  const proveedores = useMovimientosStore((state) => state.proveedores);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const {
    solicitarNavegacionAGasto,
    tarjetaMovimientoId,
    seleccionarTarjetaMovimiento,
    mostrarToast,
  } = useUi();
  const [filtroTarjetaGerencia, setFiltroTarjetaGerencia] = useState('');
  const esGerencia = rolActual === 'manager';

  const tarjetasPropias = tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioActualId && tarjeta.activo);
  const tarjetaPropiaSeleccionada = tarjetasPropias.find((tarjeta) => tarjeta.id === tarjetaMovimientoId) || tarjetasPropias[0];
  const filtroTarjeta = esGerencia
    ? filtroTarjetaGerencia === 'all'
      ? 'all'
      : tarjetasPropias.some((tarjeta) => tarjeta.id === filtroTarjetaGerencia)
        ? filtroTarjetaGerencia
        : tarjetasPropias[0]?.id || 'all'
    : tarjetaPropiaSeleccionada?.id || '';
  const lista = movimientos
    .filter((movimiento) => {
      if (esGerencia) {
        return filtroTarjeta === 'all' ||
          movimiento.tarjetaId === filtroTarjeta ||
          movimiento.tarjetaDestinoId === filtroTarjeta;
      }
      return Boolean(filtroTarjeta) &&
        (movimiento.tarjetaId === filtroTarjeta || movimiento.tarjetaDestinoId === filtroTarjeta);
    })
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.fechaCreacion.localeCompare(a.fechaCreacion));
  const porFecha = lista.reduce<Map<string, typeof lista>>((grupos, movimiento) => {
    const items = grupos.get(movimiento.fecha) || [];
    items.push(movimiento);
    grupos.set(movimiento.fecha, items);
    return grupos;
  }, new Map());

  const manejarExportacion = () => {
    try {
      exportarMovimientosExcel(lista, proveedores, tarjetas);
    } catch (error) {
      console.error('No se pudieron exportar los movimientos:', error);
      mostrarToast('No se pudo descargar el archivo de Excel.');
    }
  };

  return (
    <Stack spacing={0.75}>
      {(esGerencia || tarjetasPropias.length > 1) && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 1 }}>
          <Select
            size="small"
            value={filtroTarjeta}
            onChange={(event) => esGerencia
              ? setFiltroTarjetaGerencia(event.target.value)
              : seleccionarTarjetaMovimiento(event.target.value)}
            aria-label={esGerencia ? 'Filtrar movimientos por cuenta' : 'Mostrar movimientos de'}
            sx={{ alignSelf: 'flex-start', minWidth: 180 }}
          >
            {esGerencia && <MenuItem value="all">Todos los movimientos</MenuItem>}
            {tarjetasPropias.map((tarjeta) => (
              <MenuItem key={tarjeta.id} value={tarjeta.id}>{tarjeta.nombre}</MenuItem>
            ))}
          </Select>
          {esGerencia && (
            <Button
              variant="outlined"
              size="small"
              startIcon={<FileSpreadsheet size={16} />}
              onClick={manejarExportacion}
              disabled={!lista.length}
              sx={{ alignSelf: { xs: 'flex-end', sm: 'auto' } }}
            >
              Exportar a Excel
            </Button>
          )}
        </Stack>
      )}
      {lista.length === 0 ? (
        <Paper elevation={0} sx={{ py: 5, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            {esGerencia ? 'Aún no hay movimientos para mostrar.' : 'Aún no hay movimientos.'}
          </Typography>
        </Paper>
      ) : [...porFecha.entries()].map(([fecha, itemsFecha]) => (
        <Box key={fecha}>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 700, textTransform: 'capitalize', mb: 0.65, mt: 1 }}>
            {formatearFechaHumana(fecha)}
          </Typography>
          <Stack spacing={0.75}>
            {itemsFecha.map((movimiento) => {
              const transferencia = movimiento.tipo === 'transfer';
              const tarjetaOrigen = tarjetas.find((tarjeta) => tarjeta.id === movimiento.tarjetaId);
              const tarjetaDestino = tarjetas.find((tarjeta) => tarjeta.id === movimiento.tarjetaDestinoId);
              const titulo = transferencia ? 'Transferencia' : movimiento.categoria;
              const subtitulo = transferencia
                ? `${tarjetaOrigen?.nombre || ''} → ${tarjetaDestino?.nombre || ''}`
                : [movimiento.proyecto, movimiento.descripcion].filter(Boolean).join(' · ');
              const clicable = !transferencia && Boolean(movimiento.proyecto);
              const entrante = transferencia && filtroTarjeta !== 'all' && movimiento.tarjetaDestinoId === filtroTarjeta;
              const alertas = detectarAlertasDuplicado(movimiento, movimientos);
              const mensajeAlerta = obtenerTextoAlertaDuplicado(alertas);

              return (
                <Paper
                  key={movimiento.id}
                  component="div"
                  role={clicable ? 'button' : undefined}
                  tabIndex={clicable ? 0 : -1}
                  onKeyDown={(event) => {
                    if (clicable && (event.key === 'Enter' || event.key === ' ')) {
                      event.preventDefault();
                      solicitarNavegacionAGasto(movimiento.id, movimiento.proyecto);
                    }
                  }}
                  onClick={() => clicable && solicitarNavegacionAGasto(movimiento.id, movimiento.proyecto)}
                  elevation={0}
                  sx={{
                    width: '100%',
                    p: 1.4,
                    border: 0,
                    textAlign: 'left',
                    color: 'inherit',
                    cursor: clicable ? 'pointer' : 'default',
                    display: 'grid',
                    gridTemplateColumns: '38px minmax(0, 1fr) auto',
                    alignItems: 'center',
                    gap: 1.25,
                    '&:hover': clicable ? { bgcolor: 'action.hover' } : undefined,
                  }}
                >
                  <Box sx={{ width: 36, height: 36, borderRadius: 1.25, display: 'grid', placeItems: 'center', bgcolor: (theme) => alpha(transferencia ? theme.palette.info.main : entrante ? theme.palette.primary.main : theme.palette.secondary.main, 0.13), color: transferencia ? 'info.main' : entrante ? 'primary.main' : 'secondary.main' }}>
                    {transferencia ? <ArrowLeftRight size={18} /> : <CategoryIcon categoria={movimiento.categoria} size={18} />}
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{titulo}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', overflowWrap: 'anywhere' }}>
                      {subtitulo || (transferencia ? 'Envío entre tarjetas' : 'Sin descripción')}
                    </Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                      {(alertas.gasto || alertas.factura) && (
                        <Tooltip title={mensajeAlerta}>
                          <IconButton aria-label={mensajeAlerta} size="small" onClick={(event) => {
                            event.stopPropagation();
                            mostrarToast(mensajeAlerta);
                          }} sx={{ color: 'warning.main', p: 0.4 }}>
                            <CircleAlert size={17} />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Typography variant="body2" sx={{ fontWeight: 700, color: entrante ? 'primary.main' : 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
                        {transferencia && filtroTarjeta === 'all'
                          ? <ArrowLeftRight size={14} style={{ verticalAlign: 'middle' }} />
                          : entrante
                          ? <ArrowDownLeft size={14} style={{ verticalAlign: 'middle' }} />
                          : <ArrowUpRight size={14} style={{ verticalAlign: 'middle' }} />
                        } {formatearMoneda(movimiento.monto)}
                      </Typography>
                    </Stack>
                  </Box>
                </Paper>
              );
            })}
          </Stack>
        </Box>
      ))}
    </Stack>
  );
};
