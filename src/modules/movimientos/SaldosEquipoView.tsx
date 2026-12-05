import React from 'react';
import { Paper, Box, Typography, Stack, Avatar } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMovimientosStore } from './movimientoStore';
import { useUsuariosStore } from '../usuarios/usuarioStore';
import { calcularSaldosEquipo } from './movimientoVista';
import { formatearMoneda } from '../common/formato';

interface Props {
  onEnviarAUsuario: (usuarioId: string) => void;
}

export const SaldosEquipoView: React.FC<Props> = ({ onEnviarAUsuario }) => {
  const movimientos = useMovimientosStore((state) => state.movimientos);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const usuarios = useUsuariosStore((state) => state.usuarios);

  const saldos = calcularSaldosEquipo(movimientos, usuarios.map((usuario) => usuario.nombre), tarjetas, usuarios);

  return (
    <Stack spacing={1.5}>
      {saldos.map((persona) => {
        const esNegativo = persona.saldo < 0;

        return (
          <Paper
            key={persona.nombre}
            component="button"
            type="button"
            onClick={() => onEnviarAUsuario(persona.usuarioId)}
            elevation={0}
            sx={{
              p: 2,
              px: 2.25,
              borderRadius: 1.5,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              width: '100%',
              textAlign: 'left',
              color: 'inherit',
              cursor: 'pointer',
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
              <Avatar
                sx={{
                  width: 40,
                  height: 40,
                  bgcolor: (theme) => alpha(theme.palette.primary.main, 0.14),
                  color: 'primary.main',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                }}
              >
                {persona.iniciales}
              </Avatar>
              <Box>
                <Typography
                  variant="body2"
                  sx={{ fontWeight: 600, color: 'text.primary', fontSize: '0.9rem' }}
                >
                  {persona.nombre}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {persona.cantidadMovimientos}{' '}
                  {persona.cantidadMovimientos === 1 ? 'movimiento' : 'movimientos'}
                </Typography>
              </Box>
            </Stack>

            <Typography
              variant="subtitle1"
              sx={{
                fontWeight: 700,
                fontVariantNumeric: 'tabular-nums',
                color: esNegativo ? 'error.main' : 'primary.main',
              }}
            >
              {formatearMoneda(persona.saldo)}
            </Typography>
          </Paper>
        );
      })}
    </Stack>
  );
};
