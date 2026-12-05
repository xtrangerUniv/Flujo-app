import React, { useEffect } from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { Omnibar } from './Omnibar';
import { GrupoMovimientosCard } from './GrupoMovimientosCard';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from './movimientoStore';
import { useProyectosStore } from '../proyectos/proyectoStore';
import { construirGruposMovimientos } from './movimientoVista';
import { useUi } from '../common/useUi';

export const MovimientosView: React.FC = () => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const trabajadorActual = useConfigStore((state) => state.trabajadorActual);

  const movimientos = useMovimientosStore((state) => state.movimientos);
  const proyectos = useProyectosStore((state) => state.proyectos);
  const { agruparPor, modoFiltro, valorFiltro, filtroEstado, gastoResaltadoId, resaltarGasto } = useUi();

  useEffect(() => {
    if (!gastoResaltadoId) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById(`mov-${gastoResaltadoId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    const timeout = window.setTimeout(() => resaltarGasto(null), 1500);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [gastoResaltadoId, resaltarGasto]);

  // El servicio sin estado transforma el estado actual en los grupos listos para mostrar
  const grupos = construirGruposMovimientos({
    movimientos,
    proyectos,
    rol: rolActual,
    trabajadorActual,
    agruparPor,
    modoFiltro,
    valorFiltro,
    filtroEstado,
  });

  return (
    <Box>
      <Omnibar />

      {grupos.length === 0 ? (
        <Paper
          elevation={0}
          sx={{
            py: 5.5,
            px: 2.5,
            textAlign: 'center',
            borderRadius: 1.5,
          }}
        >
          <Typography variant="body2" color="text.secondary">
            No hay movimientos para mostrar con este filtro.
          </Typography>
        </Paper>
      ) : (
        grupos.map((grupo) => <GrupoMovimientosCard key={grupo.clave} grupo={grupo} />)
      )}
    </Box>
  );
};
