import React from 'react';
import {
  Paper,
  Box,
  Typography,
  Stack,
  IconButton,
  Chip,
  Divider,
  Tooltip,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { CircleAlert, Plus, User, Image as ImageIcon } from 'lucide-react';
import { obtenerTextoAlertaDuplicado, type GrupoVista } from './movimientoVista';
import { formatearMoneda } from '../common/formato';
import { CategoryIcon } from '../common/CategoryIcon';
import { useConfigStore } from '../common/configStore';
import { useUi } from '../common/useUi';

interface PropsGrupoCard {
  grupo: GrupoVista;
}

export const GrupoMovimientosCard: React.FC<PropsGrupoCard> = ({ grupo }) => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const { abrirModalMovimiento, gastoResaltadoId, mostrarToast } = useUi();

  return (
    <Paper
      elevation={0}
      sx={{
        mb: 2.5,
        overflow: 'hidden',
        borderRadius: 1.5,
      }}
    >
      {/* Cabecera del Grupo Principal */}
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.75,
          bgcolor: (theme) => alpha(theme.palette.text.primary, 0.025),
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 700,
              color: 'text.primary',
              textTransform: 'capitalize',
              fontSize: '0.95rem',
            }}
          >
            {grupo.titulo}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {grupo.subtitulo}
          </Typography>
        </Box>

        <Stack
          direction="row"
          spacing={1.5}
          sx={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums', alignItems: 'center' }}
        >
          {grupo.totalIngresos > 0 && (
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, color: 'primary.main', fontSize: '0.8rem' }}
            >
              ↑ {formatearMoneda(grupo.totalIngresos)}
            </Typography>
          )}
          {grupo.totalEgresos > 0 && (
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, color: 'secondary.main', fontSize: '0.8rem' }}
            >
              ↓ {formatearMoneda(grupo.totalEgresos)}
            </Typography>
          )}
        </Stack>
      </Box>

      {/* Cuerpo con Subgrupos */}
      <Box sx={{ px: { xs: 2, sm: 2.5 } }}>
        {grupo.subgrupos.map((sub, idx) => (
          <Box key={sub.clave}>
            {idx > 0 && <Divider />}
            <Box sx={{ py: 1.8 }}>
              {/* Cabecera del Subgrupo + Botón "+" inline */}
              <Stack
                direction="row"
                sx={{ mb: 1.25, justifyContent: 'space-between', alignItems: 'center' }}
              >
                <Typography
                  variant="body2"
                  sx={{
                    fontWeight: 700,
                    color: 'text.secondary',
                    textTransform: 'capitalize',
                    fontSize: '0.82rem',
                  }}
                >
                  {sub.titulo}
                </Typography>

                <Tooltip title="Agregar movimiento aquí">
                  <IconButton
                    size="small"
                    onClick={() =>
                      abrirModalMovimiento(null, sub.proyectoPreset, sub.fechaPreset)
                    }
                    sx={{
                      width: 26,
                      height: 26,
                      borderRadius: 1,
                      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.12),
                      color: 'primary.main',
                      '&:hover': {
                        bgcolor: 'primary.main',
                        color: 'primary.contrastText',
                      },
                    }}
                  >
                    <Plus size={15} strokeWidth={2.4} />
                  </IconButton>
                </Tooltip>
              </Stack>

              {/* Filas de Movimientos */}
              <Stack spacing={0.25}>
                {sub.items.map((item) => {
                  const esIngreso = item.tipo === 'income';
                  const mensajeAlerta = obtenerTextoAlertaDuplicado(item.alertasDuplicado);

                  return (
                    <Box
                      key={item.id}
                      id={`mov-${item.id}`}
                      onClick={() => abrirModalMovimiento(item.id)}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: '36px 1fr auto',
                        gap: 1.5,
                        alignItems: 'center',
                        p: 1.1,
                        mx: -1.1,
                        borderRadius: 1.25,
                        cursor: 'pointer',
                        transition: 'background-color 0.15s',
                        ...(gastoResaltadoId === item.id && {
                          animation: 'resaltar-gasto 0.55s ease-in-out 2',
                          '@keyframes resaltar-gasto': {
                            '0%, 100%': { backgroundColor: 'transparent' },
                            '50%': { backgroundColor: (theme) => alpha(theme.palette.warning.main, 0.28) },
                          },
                        }),
                        '&:hover': {
                          bgcolor: 'action.hover',
                        },
                      }}
                    >
                      {/* Ícono de Categoría */}
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: 1.25,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: (theme) =>
                            alpha(
                              esIngreso
                                ? theme.palette.primary.main
                                : theme.palette.secondary.main,
                              0.14
                            ),
                          color: esIngreso ? 'primary.main' : 'secondary.main',
                        }}
                      >
                        <CategoryIcon categoria={item.categoria} size={18} />
                      </Box>

                      {/* Detalles: Título = Categoría, Subtítulo = Descripción o Proveedor(desc) N°Factura */}
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 700,
                            color: 'text.primary',
                            fontSize: '0.86rem',
                            lineHeight: 1.3,
                          }}
                        >
                          {item.titulo}
                        </Typography>

                        <Typography
                          variant="body2"
                          sx={{
                            color: 'text.secondary',
                            fontSize: '0.79rem',
                            lineHeight: 1.35,
                            overflowWrap: 'anywhere',
                            mt: 0.15,
                          }}
                        >
                          {item.subtitulo}
                        </Typography>

                        {/* Metadatos: Estado (Sin factura / Pendiente / Factura), Creador (Gerencia) y Foto */}
                        {(item.etiquetaEstado ||
                          rolActual === 'manager' ||
                          Boolean(item.fotoFactura)) && (
                          <Stack
                            direction="row"
                            spacing={0.75}
                            useFlexGap
                            sx={{ mt: 0.6, alignItems: 'center', flexWrap: 'wrap' }}
                          >
                            {item.etiquetaEstado && (
                              <Chip
                                size="small"
                                label={item.etiquetaEstado}
                                sx={{
                                  height: 20,
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  bgcolor: (theme) =>
                                    item.etiquetaEstado === 'Pendiente'
                                      ? alpha(theme.palette.warning.main, 0.16)
                                      : item.etiquetaEstado === 'Factura'
                                      ? alpha(theme.palette.primary.main, 0.14)
                                      : alpha(theme.palette.text.secondary, 0.12),
                                  color:
                                    item.etiquetaEstado === 'Pendiente'
                                      ? 'warning.main'
                                      : item.etiquetaEstado === 'Factura'
                                      ? 'primary.main'
                                      : 'text.secondary',
                                }}
                              />
                            )}

                            {rolActual === 'manager' && (
                              <Chip
                                size="small"
                                icon={<User size={11} />}
                                label={`${item.creadoPor}${
                                  esIngreso && item.persona && item.persona !== 'Proyecto' ? ` → ${item.persona}` : ''
                                }`}
                                sx={{
                                  height: 20,
                                  fontSize: '0.67rem',
                                  fontWeight: 600,
                                  bgcolor: (theme) =>
                                    alpha(theme.palette.text.primary, 0.06),
                                  color: 'text.primary',
                                  '& .MuiChip-icon': {
                                    color: 'text.secondary',
                                    ml: 0.6,
                                  },
                                }}
                              />
                            )}

                            {Boolean(item.fotoFactura) && (
                              <Stack
                                direction="row"
                                spacing={0.4}
                                sx={{ color: 'primary.main', fontSize: '0.68rem', fontWeight: 600, alignItems: 'center' }}
                              >
                                <ImageIcon size={12} />
                                <span>Foto</span>
                              </Stack>
                            )}
                          </Stack>
                        )}
                      </Box>

                      {/* Monto alineado a la derecha */}
                      <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
                        {(item.alertasDuplicado.gasto || item.alertasDuplicado.factura) && (
                          <Tooltip title={mensajeAlerta}>
                            <IconButton
                              aria-label={mensajeAlerta}
                              size="small"
                              onClick={(event) => {
                                event.stopPropagation();
                                mostrarToast(mensajeAlerta);
                              }}
                              sx={{ color: 'warning.main', p: 0.4 }}
                            >
                              <CircleAlert size={17} />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 700,
                            textAlign: 'right',
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                            color: esIngreso ? 'primary.main' : 'text.primary',
                            fontSize: '0.86rem',
                          }}
                        >
                          {esIngreso ? '↑' : '↓'} {formatearMoneda(item.monto)}
                        </Typography>
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            </Box>
          </Box>
        ))}
      </Box>
    </Paper>
  );
};
