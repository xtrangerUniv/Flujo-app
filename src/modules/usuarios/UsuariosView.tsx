import React, { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Plus, Trash2, UserRoundPlus, X } from 'lucide-react';
import type { UsuarioDB } from '../common/flujoDb';
import { useConfigStore } from '../common/configStore';
import { useUsuariosStore } from './usuarioStore';
import { useUi } from '../common/useUi';

interface DraftTarjeta {
  id?: string;
  nombre: string;
}

interface DialogoUsuarioProps {
  usuario: UsuarioDB | null;
  tarjetas: DraftTarjeta[];
  onClose: () => void;
}

const DialogoUsuario: React.FC<DialogoUsuarioProps> = ({ usuario, tarjetas: tarjetasIniciales, onClose }) => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const crearUsuario = useUsuariosStore((state) => state.crear);
  const guardarUsuario = useUsuariosStore((state) => state.guardar);
  const eliminarUsuario = useUsuariosStore((state) => state.eliminar);
  const { mostrarToast } = useUi();
  const [nombre, setNombre] = useState(usuario?.nombre || '');
  const [rol, setRol] = useState<UsuarioDB['rol']>(usuario?.rol || 'worker');
  const [tarjetas, setTarjetas] = useState<DraftTarjeta[]>(tarjetasIniciales.length ? tarjetasIniciales : [{ nombre: '' }]);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const inicial = JSON.stringify({ nombre: usuario?.nombre || '', rol: usuario?.rol || 'worker', tarjetas: tarjetasIniciales });
  const actual = JSON.stringify({ nombre, rol, tarjetas });
  const cambios = actual !== inicial;

  const cerrar = () => {
    if (cambios) setConfirmarSalir(true);
    else onClose();
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (guardando) return;
    setGuardando(true);
    try {
      if (usuario) {
        await guardarUsuario({ id: usuario.id, nombre, rol, tarjetas: tarjetas.map((tarjeta, index) => ({
          ...tarjeta,
          nombre: tarjeta.nombre.trim() || (index === 0 ? nombre : ''),
        })) }, rolActual);
        mostrarToast('Usuario actualizado.');
      } else {
        await crearUsuario({
          nombre,
          rol,
          tarjetas: tarjetas.map((tarjeta, index) => tarjeta.nombre.trim() || (index === 0 ? nombre : '')),
        }, rolActual);
        mostrarToast('Usuario creado. Contraseña inicial: nombre del usuario.');
      }
      onClose();
    } catch (error) {
      const codigo = error instanceof Error ? error.message : '';
      const mensajes: Record<string, string> = {
        USUARIO_INVALIDO: 'Ya existe un usuario con ese nombre.',
        TARJETA_NOMBRE_DUPLICADO: 'Cada tarjeta necesita un nombre único.',
        NOMBRE_TARJETA_REQUERIDO: 'Completa el nombre de cada tarjeta.',
        ULTIMA_GERENCIA: 'Debe quedar al menos un usuario de gerencia.',
      };
      mostrarToast(mensajes[codigo] || 'No se pudo guardar el usuario.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!usuario || eliminando) return;
    setEliminando(true);
    try {
      await eliminarUsuario(usuario.id, rolActual);
      mostrarToast('Usuario eliminado.');
      onClose();
    } catch (error) {
      mostrarToast(error instanceof Error && error.message === 'ULTIMA_GERENCIA'
        ? 'Debe quedar al menos un usuario de gerencia.'
        : 'No se pudo eliminar el usuario.');
    } finally {
      setEliminando(false);
    }
  };

  return (
    <>
      <Dialog open onClose={guardando ? undefined : cerrar} fullWidth maxWidth="xs">
        <form onSubmit={guardar}>
          <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
            {usuario ? 'Editar usuario' : 'Nuevo usuario'}
            <IconButton aria-label="Cerrar" onClick={cerrar} size="small" disabled={guardando}><X size={19} /></IconButton>
          </DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              <TextField required autoFocus size="small" label="Nombre" value={nombre} onChange={(event) => setNombre(event.target.value)} />
              <Select size="small" value={rol} onChange={(event) => setRol(event.target.value as UsuarioDB['rol'])}>
                <MenuItem value="worker">Trabajador</MenuItem>
                <MenuItem value="manager">Gerencia</MenuItem>
              </Select>
              <Stack spacing={0.75}>
                {tarjetas.map((tarjeta, index) => (
                  <Stack key={tarjeta.id || `new-${index}`} direction="row" spacing={0.75}>
                    <TextField
                      required
                      size="small"
                      fullWidth
                      label={index === 0 ? 'Tarjeta inicial' : `Tarjeta ${index + 1}`}
                      value={tarjeta.nombre || (index === 0 ? nombre : '')}
                      onChange={(event) => setTarjetas((actuales) => actuales.map((item, i) => i === index ? { ...item, nombre: event.target.value } : item))}
                    />
                    <Tooltip title="Quitar tarjeta">
                      <span><IconButton aria-label="Quitar tarjeta" onClick={() => setTarjetas((actuales) => actuales.filter((_, i) => i !== index))}><Trash2 size={16} /></IconButton></span>
                    </Tooltip>
                  </Stack>
                ))}
                <Button type="button" size="small" startIcon={<Plus size={16} />} onClick={() => setTarjetas((actuales) => [...actuales, { nombre: '' }])} sx={{ alignSelf: 'flex-start' }}>
                  Añadir tarjeta
                </Button>
              </Stack>
              {!usuario && <Typography variant="caption" color="text.secondary">La contraseña inicial es el nombre del usuario.</Typography>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            {usuario && <Button color="error" startIcon={eliminando ? <CircularProgress size={16} color="inherit" /> : <Trash2 size={16} />} onClick={() => setConfirmarEliminar(true)} sx={{ mr: 'auto' }} disabled={guardando || eliminando}>Eliminar</Button>}
            <Button color="inherit" onClick={cerrar} disabled={guardando}>Cancelar</Button>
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
        <DialogTitle sx={{ fontWeight: 700 }}>Eliminar usuario</DialogTitle>
        <DialogContent><Typography variant="body2" color="text.secondary">Su historial se conservará y ya no podrá iniciar sesión.</Typography></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmarEliminar(false)} disabled={eliminando}>Cancelar</Button>
          <Button color="error" variant="contained" onClick={eliminar} disabled={eliminando}>{eliminando ? <CircularProgress size={20} color="inherit" /> : 'Eliminar'}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export const UsuariosView: React.FC = () => {
  const usuarios = useUsuariosStore((state) => state.usuarios);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<UsuarioDB | null>(null);
  const [crearAbierto, setCrearAbierto] = useState(false);
  const editar = (usuario: UsuarioDB) => {
    setUsuarioSeleccionado(usuario);
  };

  return (
    <Stack spacing={1}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Usuarios</Typography>
        <Tooltip title="Añadir usuario">
          <IconButton aria-label="Añadir usuario" color="primary" onClick={() => setCrearAbierto(true)} sx={{ border: 1, borderColor: 'divider', borderRadius: 1.25 }}>
            <UserRoundPlus size={19} />
          </IconButton>
        </Tooltip>
      </Stack>
      {usuarios.map((usuario) => {
        const cantidadMedios = tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuario.id && tarjeta.activo).length;
        return (
          <Paper
            key={usuario.id}
            component="button"
            type="button"
            onClick={() => editar(usuario)}
            elevation={0}
            sx={{ p: 1.5, width: '100%', display: 'flex', alignItems: 'center', gap: 1.5, textAlign: 'left', color: 'inherit', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
          >
            <Avatar sx={{ width: 38, height: 38, fontSize: '0.75rem', fontWeight: 700 }}>{usuario.nombre.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase()}</Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 650 }}>{usuario.nombre}</Typography>
              <Typography variant="caption" color="text.secondary">{usuario.rol === 'manager' ? 'Gerencia' : 'Trabajador'} · {cantidadMedios} {cantidadMedios === 1 ? 'medio activo' : 'medios activos'}</Typography>
            </Box>
          </Paper>
        );
      })}
      {crearAbierto && <DialogoUsuario key="crear" usuario={null} tarjetas={[]} onClose={() => setCrearAbierto(false)} />}
      {usuarioSeleccionado && <DialogoUsuario key={usuarioSeleccionado.id} usuario={usuarioSeleccionado} tarjetas={tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioSeleccionado.id && tarjeta.activo).map(({ id, nombre }) => ({ id, nombre }))} onClose={() => setUsuarioSeleccionado(null)} />}
    </Stack>
  );
};