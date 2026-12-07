import React, { useState } from 'react';
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { X } from 'lucide-react';
import type { ProveedorDB } from '../common/flujoDb';
import { useMovimientosStore } from '../movimientos/movimientoStore';
import { useUi } from '../common/useUi';

interface Props {
  proveedor: ProveedorDB | null;
  onClose: () => void;
  onSaved?: (datos: { nombreComercial: string; ruc: string; razonSocial: string }) => void;
}

export const ProveedorDialog: React.FC<Props> = ({ proveedor, onClose, onSaved }) => {
  const guardarProveedor = useMovimientosStore((state) => state.guardarProveedor);
  const { mostrarToast } = useUi();
  const [nombreComercial, setNombreComercial] = useState(proveedor?.nombreComercial || '');
  const [ruc, setRuc] = useState(proveedor?.ruc || '');
  const [razonSocial, setRazonSocial] = useState(proveedor?.razonSocial || '');
  const [errorVacio, setErrorVacio] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [guardando, setGuardando] = useState(false);

  const actualizar = (campo: 'nombreComercial' | 'ruc' | 'razonSocial', valor: string) => {
    const tieneDato = [nombreComercial, ruc, razonSocial].some(Boolean) || Boolean(valor.trim());
    if (tieneDato) setErrorVacio(false);
    setErrorGeneral('');
    if (campo === 'nombreComercial') setNombreComercial(valor);
    if (campo === 'ruc') setRuc(valor);
    if (campo === 'razonSocial') setRazonSocial(valor);
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (guardando) return;
    if (![nombreComercial, ruc, razonSocial].some((valor) => valor.trim())) {
      setErrorVacio(true);
      setErrorGeneral('Ingresa al menos un dato para guardar el proveedor.');
      requestAnimationFrame(() => {
        const campo = document.getElementById('proveedor-nombre-comercial');
        campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        campo?.focus();
      });
      return;
    }

    setGuardando(true);
    try {
      await guardarProveedor({
        id: proveedor?.id,
        nombreComercial,
        ruc,
        razonSocial,
      });
      onSaved?.({ nombreComercial, ruc, razonSocial });
      mostrarToast(proveedor ? 'Proveedor actualizado.' : 'Proveedor registrado.');
      onClose();
    } catch (error) {
      const codigo = error instanceof Error ? error.message : '';
      setErrorGeneral(
        codigo === 'PROVEEDOR_DUPLICADO_AMBIGUO'
          ? 'Estos datos coinciden con más de un proveedor. Revisa el RUC y los nombres.'
          : 'No se pudo guardar el proveedor. Inténtalo de nuevo.'
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open onClose={guardando ? undefined : onClose} fullWidth maxWidth="xs">
      <form onSubmit={guardar} noValidate>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
          {proveedor ? 'Completar proveedor' : 'Nuevo proveedor'}
          <IconButton aria-label="Cerrar" onClick={onClose} size="small" disabled={guardando}><X size={19} /></IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Puedes guardar el proveedor con cualquiera de estos datos y completar los demás después.
            </Typography>
            <TextField
              id="proveedor-nombre-comercial"
              size="small"
              label="Nombre comercial"
              value={nombreComercial}
              onChange={(event) => actualizar('nombreComercial', event.target.value)}
              error={errorVacio}
              autoFocus
            />
            <TextField
              id="proveedor-ruc"
              size="small"
              label="RUC"
              value={ruc}
              onChange={(event) => actualizar('ruc', event.target.value)}
              error={errorVacio}
            />
            <TextField
              id="proveedor-razon-social"
              size="small"
              label="Razón social"
              value={razonSocial}
              onChange={(event) => actualizar('razonSocial', event.target.value)}
              error={errorVacio}
            />
            {errorGeneral && <Typography role="alert" variant="caption" color="error">{errorGeneral}</Typography>}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={onClose} disabled={guardando}>Cancelar</Button>
          <Button type="submit" variant="contained" disabled={guardando}>
            {guardando ? <CircularProgress size={20} color="inherit" /> : proveedor ? 'Guardar cambios' : 'Agregar proveedor'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};
