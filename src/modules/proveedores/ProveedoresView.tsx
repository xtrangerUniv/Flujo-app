import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  InputAdornment,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Building2, Plus, Search } from 'lucide-react';
import { useMovimientosStore } from '../movimientos/movimientoStore';
import type { ProveedorDB } from '../common/flujoDb';
import { ProveedorDialog } from './ProveedorDialog';
import {
  obtenerDatosPendientesProveedor,
  obtenerNombreProveedor,
  ordenarProveedoresPorCreacion,
} from './proveedorService';

type FiltroProveedor = 'all' | 'pending' | 'complete';

const fechaCreacionTexto = (fecha?: string): string | null => {
  if (!fecha) return null;
  const date = new Date(fecha);
  if (Number.isNaN(date.getTime()) || date.getFullYear() < 2000) return null;
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(date);
};

export const ProveedoresView: React.FC = () => {
  const proveedores = useMovimientosStore((state) => state.proveedores);
  const [filtro, setFiltro] = useState<FiltroProveedor>('all');
  const [busqueda, setBusqueda] = useState('');
  const [proveedorEditando, setProveedorEditando] = useState<ProveedorDB | null>(null);
  const [crearAbierto, setCrearAbierto] = useState(false);

  const ordenados = useMemo(() => ordenarProveedoresPorCreacion(proveedores), [proveedores]);
  const pendientes = ordenados.filter((proveedor) => obtenerDatosPendientesProveedor(proveedor).length > 0);
  const consulta = busqueda.trim().toLocaleLowerCase('es-EC');
  const visibles = ordenados.filter((proveedor) => {
    const camposPendientes = obtenerDatosPendientesProveedor(proveedor);
    const coincideEstado = filtro === 'all' ||
      (filtro === 'pending' && camposPendientes.length > 0) ||
      (filtro === 'complete' && camposPendientes.length === 0);
    const texto = [proveedor.nombreComercial, proveedor.razonSocial, proveedor.ruc]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('es-EC');
    return coincideEstado && (!consulta || texto.includes(consulta));
  });

  return (
    <Stack spacing={1.5}>
      <Paper elevation={0} sx={{ px: 2, py: 1.25 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Proveedores</Typography>
          <Button
            variant="contained"
            startIcon={<Plus size={17} />}
            onClick={() => setCrearAbierto(true)}
            sx={{ flexShrink: 0 }}
          >
            Agregar proveedores
          </Button>
        </Stack>
      </Paper>

      <Paper elevation={0} sx={{ p: 0.75 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ alignItems: { sm: 'center' } }}>
          <Tabs
            value={filtro}
            onChange={(_, value: FiltroProveedor) => setFiltro(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 40, flex: 1, '& .MuiTab-root': { minHeight: 40, fontWeight: 600, fontSize: '0.82rem' } }}
          >
            <Tab value="all" label={`Todos (${proveedores.length})`} />
            <Tab value="pending" label={`Por completar (${pendientes.length})`} />
            <Tab value="complete" label={`Completos (${proveedores.length - pendientes.length})`} />
          </Tabs>
          <TextField
            size="small"
            value={busqueda}
            onChange={(event) => setBusqueda(event.target.value)}
            placeholder="Buscar proveedor"
            sx={{ minWidth: { sm: 220 }, mr: 0.5 }}
            slotProps={{
              input: {
                startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment>,
              },
            }}
          />
        </Stack>
      </Paper>

      {visibles.length === 0 ? (
        <Paper elevation={0} sx={{ py: 5, px: 2, textAlign: 'center' }}>
          <Typography variant="body2" color="text.secondary">
            {proveedores.length ? 'No hay proveedores que coincidan con este filtro.' : 'Aún no se han agregado proveedores.'}
          </Typography>
        </Paper>
      ) : (
        visibles.map((proveedor) => {
          const faltantes = obtenerDatosPendientesProveedor(proveedor);
          const fechaCreacion = fechaCreacionTexto(proveedor.fechaCreacion);
          return (
            <Paper
              key={proveedor.id}
              component="button"
              type="button"
              onClick={() => setProveedorEditando(proveedor)}
              elevation={0}
              sx={{
                width: '100%',
                p: 1.75,
                textAlign: 'left',
                cursor: 'pointer',
                color: 'inherit',
                '&:hover': { bgcolor: 'action.hover' },
                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
              }}
            >
              <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start' }}>
                <Box sx={{ width: 38, height: 38, flexShrink: 0, borderRadius: 1.25, bgcolor: 'action.hover', color: 'primary.main', display: 'grid', placeItems: 'center' }}>
                  <Building2 size={18} />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.75 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                      {obtenerNombreProveedor(proveedor)}
                    </Typography>
                    {faltantes.length > 0 && <Chip size="small" color="warning" variant="outlined" label="Pendiente" />}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.45, overflowWrap: 'anywhere' }}>
                    {[proveedor.nombreComercial, proveedor.ruc && `RUC ${proveedor.ruc}`, proveedor.razonSocial]
                      .filter(Boolean)
                      .join(' · ')}
                  </Typography>
                  {fechaCreacion && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.55 }}>
                      {fechaCreacion}
                    </Typography>
                  )}
                </Box>
              </Stack>
            </Paper>
          );
        })
      )}

      {(crearAbierto || proveedorEditando) && (
        <ProveedorDialog
          proveedor={proveedorEditando}
          onClose={() => {
            setCrearAbierto(false);
            setProveedorEditando(null);
          }}
        />
      )}
    </Stack>
  );
};
