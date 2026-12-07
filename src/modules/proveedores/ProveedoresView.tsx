import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  Tooltip,
} from '@mui/material';
import { Building2, FileSpreadsheet, Plus, Search } from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from '../movimientos/movimientoStore';
import type { ProveedorDB } from '../common/flujoDb';
import { useUi } from '../common/useUi';
import { ProveedorDialog } from './ProveedorDialog';
import {
  obtenerDatosPendientesProveedor,
  obtenerNombreProveedor,
  ordenarProveedoresPorCreacion,
} from './proveedorService';

type FiltroProveedor = 'all' | 'pending';

const fechaCreacionTexto = (fecha?: string): string | null => {
  if (!fecha) return null;
  const date = new Date(fecha);
  if (Number.isNaN(date.getTime()) || date.getFullYear() < 2000) return null;
  return new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' }).format(date);
};

export const ProveedoresView: React.FC = () => {
  const proveedores = useMovimientosStore((state) => state.proveedores);
  const importarProveedores = useMovimientosStore((state) => state.importarProveedores);
  const rolActual = useConfigStore((state) => state.rolActual);
  const { mostrarToast } = useUi();
  const [filtro, setFiltro] = useState<FiltroProveedor>('all');
  const [busqueda, setBusqueda] = useState('');
  const [proveedorEditando, setProveedorEditando] = useState<ProveedorDB | null>(null);
  const [crearAbierto, setCrearAbierto] = useState(false);
  const [importando, setImportando] = useState(false);
  const [guiaImportacionAbierta, setGuiaImportacionAbierta] = useState(false);
  const archivoExcelRef = useRef<HTMLInputElement | null>(null);

  const ordenados = useMemo(() => ordenarProveedoresPorCreacion(proveedores), [proveedores]);
  const pendientes = ordenados.filter((proveedor) => obtenerDatosPendientesProveedor(proveedor).length > 0);
  const consulta = busqueda.trim().toLocaleLowerCase('es-EC');
  const visibles = ordenados.filter((proveedor) => {
    const camposPendientes = obtenerDatosPendientesProveedor(proveedor);
    const coincideEstado = filtro === 'all' || (filtro === 'pending' && camposPendientes.length > 0);
    const texto = [proveedor.nombreComercial, proveedor.razonSocial, proveedor.ruc]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('es-EC');
    return coincideEstado && (!consulta || texto.includes(consulta));
  });

  const manejarImportacionExcel = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = event.target.files?.[0];
    event.target.value = '';
    if (!archivo) return;
    setGuiaImportacionAbierta(true);
    setImportando(true);
    try {
      const { leerProveedoresExcel } = await import('./proveedorImportService');
      const lectura = await leerProveedoresExcel(archivo);
      if (!lectura.proveedores.length) {
        setGuiaImportacionAbierta(false);
        mostrarToast('No se encontraron proveedores válidos en el Excel.');
        return;
      }
      const resultado = await importarProveedores(lectura.proveedores, rolActual);
      setGuiaImportacionAbierta(false);
      mostrarToast(
        `Proveedores importados: ${resultado.creados}. Duplicados omitidos: ${resultado.duplicados}. Filas inválidas: ${lectura.filasInvalidas}.`
      );
    } catch (error) {
      setGuiaImportacionAbierta(false);
      console.error('No se pudieron importar los proveedores:', error);
      const codigo = error instanceof Error ? error.message : '';
      mostrarToast(codigo.startsWith('EXCEL_')
        ? 'No se pudo leer el Excel. Revisa que tenga encabezados y formato .xlsx.'
        : 'No se pudieron importar los proveedores. Inténtalo nuevamente.');
    } finally {
      setGuiaImportacionAbierta(false);
      setImportando(false);
    }
  };

  const abrirImportacionExcel = () => {
    setGuiaImportacionAbierta(true);
    archivoExcelRef.current?.click();
  };

  return (
    <Stack spacing={1}>
      <Paper elevation={0} sx={{ px: 1.5, py: 1.25 }}>
        <input
          ref={archivoExcelRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={manejarImportacionExcel}
          hidden
        />
        <Stack spacing={1}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Proveedores</Typography>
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
            </Tabs>
            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flex: { sm: '0 0 auto' } }}>
              <TextField
                size="small"
                value={busqueda}
                onChange={(event) => setBusqueda(event.target.value)}
                placeholder="Buscar proveedor"
                sx={{ flex: 1, minWidth: 0, width: { sm: 220 }, mr: 0.5 }}
                slotProps={{
                  input: {
                    startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment>,
                  },
                }}
              />
              <Tooltip title="Importar .xlsx: RUC, Nombre comercial y Razón social">
                <span>
                  <IconButton
                    aria-label="Importar proveedores desde Excel"
                    color="primary"
                    onClick={abrirImportacionExcel}
                    disabled={importando}
                    sx={{ flexShrink: 0 }}
                  >
                    {importando ? <CircularProgress size={19} color="inherit" /> : <FileSpreadsheet size={19} />}
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title="Agregar proveedor">
                <IconButton
                  aria-label="Agregar proveedor"
                  color="primary"
                  onClick={() => setCrearAbierto(true)}
                  sx={{ flexShrink: 0, border: 1, borderColor: 'divider', borderRadius: 1.25 }}
                >
                  <Plus size={19} />
                </IconButton>
              </Tooltip>
            </Stack>
          </Stack>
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
      <Snackbar
        open={guiaImportacionAbierta}
        autoHideDuration={10000}
        onClose={() => setGuiaImportacionAbierta(false)}
        message="Ingrese los proveedores en este orden: RUC, Nombre comercial, Razón social. La primera fila debe contener los encabezados."
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Stack>
  );
};
