import React, { useMemo, useState } from 'react';
import { Autocomplete, CircularProgress, Dialog, DialogTitle, DialogContent, DialogActions, Button, IconButton, Stack, TextField, Typography } from '@mui/material';
import { X } from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from './movimientoStore';
import { useUsuariosStore } from '../usuarios/usuarioStore';
import { useUi } from '../common/useUi';

type CampoTransferencia = 'origen' | 'destino' | 'monto';

interface Props {
  open: boolean;
  onClose: () => void;
  initialRecipientId?: string;
}

export const TransferenciaModal: React.FC<Props> = (props) =>
  props.open ? <TransferenciaDialog {...props} /> : null;

const TransferenciaDialog: React.FC<Props> = ({ open, onClose, initialRecipientId = '' }) => {
  const usuarioActualId = useConfigStore((state) => state.usuarioActualId);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const movimientos = useMovimientosStore((state) => state.movimientos);
  const registrarTransferencia = useMovimientosStore((state) => state.registrarTransferencia);
  const { mostrarToast } = useUi();
  const tarjetasOrigen = useMemo(
    () => tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioActualId && tarjeta.activo),
    [tarjetas, usuarioActualId]
  );
  const frecuencias = useMemo(() => {
    const origen = new Map<string, number>();
    const destino = new Map<string, number>();
    movimientos.filter((movimiento) => movimiento.tipo === 'transfer').forEach((movimiento) => {
      if (movimiento.tarjetaId) origen.set(movimiento.tarjetaId, (origen.get(movimiento.tarjetaId) || 0) + 1);
      if (movimiento.tarjetaDestinoId) destino.set(movimiento.tarjetaDestinoId, (destino.get(movimiento.tarjetaDestinoId) || 0) + 1);
    });
    return { origen, destino };
  }, [movimientos]);
  const tarjetaOrigenPreferida = [...tarjetasOrigen].sort(
    (a, b) => (frecuencias.origen.get(b.id) || 0) - (frecuencias.origen.get(a.id) || 0)
  )[0];
  const opcionesDestinoIniciales = tarjetas.filter((tarjeta) =>
    tarjeta.id !== tarjetaOrigenPreferida?.id && tarjeta.activo
  );
  const destinatarioPreferido = [...opcionesDestinoIniciales].sort(
    (a, b) => (frecuencias.destino.get(b.id) || 0) - (frecuencias.destino.get(a.id) || 0)
  )[0];
  const destinatarioInicial = initialRecipientId && opcionesDestinoIniciales.some((tarjeta) => tarjeta.id === initialRecipientId)
    ? initialRecipientId
    : destinatarioPreferido?.id || '';
  const [tarjetaDestinoId, setTarjetaDestinoId] = useState(destinatarioInicial);
  const [tarjetaOrigenId, setTarjetaOrigenId] = useState(tarjetaOrigenPreferida?.id || '');
  const [monto, setMonto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<Partial<Record<CampoTransferencia, string>>>({});
  const tarjetaOrigen = tarjetasOrigen.length === 1
    ? tarjetasOrigen[0]
    : tarjetasOrigen.find((tarjeta) => tarjeta.id === tarjetaOrigenId);
  const destinos = tarjetas.filter((tarjeta) => tarjeta.id !== tarjetaOrigen?.id && tarjeta.activo);

  const cerrarForzado = () => {
    setTarjetaOrigenId('');
    setTarjetaDestinoId(initialRecipientId);
    setMonto('');
    setErrores({});
    onClose();
  };

  const cerrar = () => {
    if (guardando) return;
    cerrarForzado();
  };

  const limpiarError = (campo: CampoTransferencia) => {
    setErrores((actuales) => {
      if (!actuales[campo]) return actuales;
      const siguientes = { ...actuales };
      delete siguientes[campo];
      return siguientes;
    });
  };

  const enfocarCampo = (campo: CampoTransferencia) => {
    requestAnimationFrame(() => {
      const contenedor = document.getElementById(`transferencia-${campo}`);
      contenedor?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      contenedor?.querySelector<HTMLElement>('input, [role="combobox"]')?.focus();
    });
  };

  const enviar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (guardando) return;
    const nuevosErrores: Partial<Record<CampoTransferencia, string>> = {};
    if (tarjetasOrigen.length > 1 && !tarjetaOrigen) {
      nuevosErrores.origen = 'Selecciona la cuenta desde la que enviarás el dinero.';
    }
    if (!tarjetaDestinoId || tarjetaDestinoId === tarjetaOrigen?.id) {
      nuevosErrores.destino = 'Selecciona la cuenta de la persona que recibirá el dinero.';
    }
    if (!Number.isFinite(Number(monto)) || Number(monto) <= 0) {
      nuevosErrores.monto = 'Ingresa un monto mayor que cero.';
    }
    setErrores(nuevosErrores);
    const primerCampo = (Object.keys(nuevosErrores) as CampoTransferencia[])[0];
    if (primerCampo) {
      enfocarCampo(primerCampo);
      return;
    }
    if (!tarjetaOrigen) return;

    setGuardando(true);
    try {
      await registrarTransferencia({
        monto: Number(monto),
        tarjetaOrigenId: tarjetaOrigen.id,
        tarjetaDestinoId,
        usuarioActualId,
      });
      cerrarForzado();
      mostrarToast('Transferencia enviada.');
    } catch (error) {
      const codigo = error instanceof Error ? error.message : '';
      if (codigo === 'TARJETA_ORIGEN_INVALIDA' || codigo === 'TARJETA_TRANSFERENCIA_INVALIDA') {
        const campo = codigo === 'TARJETA_ORIGEN_INVALIDA' ? 'origen' : 'destino';
        setErrores((actuales) => ({
          ...actuales,
          [campo]: campo === 'origen'
            ? 'La cuenta de origen ya no está disponible. Selecciona otra.'
            : 'La cuenta seleccionada no está disponible. Elige otra cuenta.',
        }));
        enfocarCampo(campo);
      } else if (codigo === 'MONTO_INVALIDO') {
        setErrores((actuales) => ({ ...actuales, monto: 'Ingresa un monto mayor que cero.' }));
        enfocarCampo('monto');
      } else {
        mostrarToast('No se pudo completar el envío. Revisa las cuentas y vuelve a intentarlo.');
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Dialog open={open} onClose={cerrar} fullWidth maxWidth="xs">
      <form onSubmit={enviar} noValidate>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
          Enviar dinero
          <IconButton aria-label="Cerrar" onClick={cerrar} size="small" disabled={guardando}><X size={19} /></IconButton>
        </DialogTitle>
        <DialogContent>
          {tarjetasOrigen.length === 0 ? (
            <Typography color="text.secondary" variant="body2" sx={{ py: 1 }}>
              No tienes una cuenta activa para enviar dinero. Pide a gerencia que configure una cuenta para ti.
            </Typography>
          ) : destinos.length === 0 ? (
            <Typography color="text.secondary" variant="body2" sx={{ py: 1 }}>
              No hay otra cuenta activa que pueda recibir este envío.
            </Typography>
          ) : (
            <Stack spacing={2} sx={{ pt: 1 }}>
              {tarjetasOrigen.length > 1 ? (
                <BoxTransferencia id="origen">
                  <Autocomplete
                    options={tarjetasOrigen}
                    value={tarjetaOrigen || null}
                    onChange={(_, tarjeta) => {
                      setTarjetaOrigenId(tarjeta?.id || '');
                      if (tarjeta?.id === tarjetaDestinoId) setTarjetaDestinoId('');
                      limpiarError('origen');
                    }}
                    getOptionLabel={(tarjeta) => tarjeta.nombre}
                    isOptionEqualToValue={(opcion, valor) => opcion.id === valor.id}
                    renderOption={(props, tarjeta) => <li {...props} key={tarjeta.id}>{tarjeta.nombre}</li>}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        required
                        size="small"
                        label="Enviar desde"
                        placeholder="Elegir cuenta de origen"
                        error={Boolean(errores.origen)}
                        helperText={errores.origen}
                      />
                    )}
                  />
                </BoxTransferencia>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Cuenta de origen: <strong>{tarjetaOrigen?.nombre}</strong>
                </Typography>
              )}
              <BoxTransferencia id="destino">
                <Autocomplete
                  options={destinos}
                  value={destinos.find((tarjeta) => tarjeta.id === tarjetaDestinoId) || null}
                  onChange={(_, tarjeta) => {
                    setTarjetaDestinoId(tarjeta?.id || '');
                    limpiarError('destino');
                  }}
                  getOptionLabel={(tarjeta) => tarjeta.nombre}
                  isOptionEqualToValue={(opcion, valor) => opcion.id === valor.id}
                  renderOption={(props, tarjeta) => <li {...props} key={tarjeta.id}>{tarjeta.nombre}</li>}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      required
                      size="small"
                      label="Destinatario"
                      placeholder="Buscar cuenta destinataria"
                      error={Boolean(errores.destino)}
                      helperText={errores.destino}
                    />
                  )}
                />
              </BoxTransferencia>
              <BoxTransferencia id="monto">
                <TextField
                  required
                  size="small"
                  type="number"
                  label="Monto"
                  value={monto}
                  onChange={(event) => {
                    setMonto(event.target.value);
                    limpiarError('monto');
                  }}
                  error={Boolean(errores.monto)}
                  helperText={errores.monto}
                  fullWidth
                  slotProps={{ htmlInput: { min: '0.01', step: '0.01' } }}
                />
              </BoxTransferencia>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={cerrar} color="inherit" disabled={guardando}>Cancelar</Button>
          <Button
            type="submit"
            variant="contained"
            color="success"
            disabled={!tarjetaOrigen || !destinos.length || guardando}
          >
            {guardando ? <CircularProgress size={20} color="inherit" /> : 'Enviar'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

const BoxTransferencia: React.FC<React.PropsWithChildren<{ id: CampoTransferencia }>> = ({ id, children }) => (
  <div id={`transferencia-${id}`}>{children}</div>
);
