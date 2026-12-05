import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Box,
  Typography,
  Button,
  IconButton,
  Tooltip,
  Stack,
  Avatar,
  Menu,
  MenuItem,
  Divider,
  Switch,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { KeyRound, LogOut } from 'lucide-react';
import { useConfigStore } from './configStore';
import { useMovimientosStore } from '../movimientos/movimientoStore';
import { useUsuariosStore } from '../usuarios/usuarioStore';
import { useUi } from './useUi';
import { calcularSaldoDisponible } from '../movimientos/movimientoService';
import { formatearMoneda } from './formato';

export const Topbar: React.FC = () => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const trabajadorActual = useConfigStore((state) => state.trabajadorActual);
  const usuarioActualId = useConfigStore((state) => state.usuarioActualId);
  const cambiarRol = useConfigStore((state) => state.cambiarRol);
  const cerrarSesion = useConfigStore((state) => state.cerrarSesion);
  const cambiarContrasena = useUsuariosStore((state) => state.cambiarContrasena);
  const { modo, alternarModoTema, cambiarVista, mostrarToast } = useUi();

  const movimientos = useMovimientosStore((state) => state.movimientos);
  const usuarios = useUsuariosStore((state) => state.usuarios);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const [menuPerfil, setMenuPerfil] = useState<HTMLElement | null>(null);
  const [dialogoContrasena, setDialogoContrasena] = useState(false);
  const [contrasenaNueva, setContrasenaNueva] = useState('');
  const [confirmacionContrasena, setConfirmacionContrasena] = useState('');

  const saldo = calcularSaldoDisponible(movimientos, trabajadorActual, tarjetas, usuarioActualId);
  const esNegativo = saldo < 0;
  const usuarioActual = usuarios.find((usuario) => usuario.id === usuarioActualId);
  const iniciales = (usuarioActual?.nombre || trabajadorActual).trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase();

  return (
    <AppBar
      position="sticky"
      elevation={0}
      color="default"
      sx={{
        bgcolor: 'background.paper',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Toolbar
        sx={{
          minHeight: { xs: 58, sm: 64 },
          px: { xs: 1.5, sm: 2.5 },
          display: 'flex',
          justifyContent: 'space-between',
          gap: 1.5,
        }}
      >
        {/* Marca SKC */}
        <Stack direction="row" spacing={1.25} sx={{ flexShrink: 0, alignItems: 'center' }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1,
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              fontSize: '0.82rem',
            }}
          >
            SKC
          </Box>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 700,
              color: 'text.primary',
              letterSpacing: '-0.3px',
              fontSize: { xs: '0.95rem', sm: '1.05rem' },
            }}
          >
            Flujo SKC
          </Typography>
        </Stack>


        <Stack direction="row" spacing={1.25} sx={{ ml: 'auto', alignItems: 'center' }}>
          {import.meta.env.DEV && <Box
            sx={{
              display: { xs: 'none', sm: 'flex' },
              bgcolor: 'background.default',
              p: 0.4,
              borderRadius: 1.25,
              border: 1,
              borderColor: 'divider',
            }}
          >
            
            
          </Box>}

          <Tooltip title="Saldo disponible">
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1.4,
                py: 0.7,
                borderRadius: 1.25,
                bgcolor: (theme) =>
                  alpha(
                    esNegativo ? theme.palette.error.main : theme.palette.primary.main,
                    0.12
                  ),
                color: esNegativo ? 'error.main' : 'primary.main',
                border: 1,
                borderColor: (theme) =>
                  alpha(
                    esNegativo ? theme.palette.error.main : theme.palette.primary.main,
                    0.24
                  ),
                fontVariantNumeric: 'tabular-nums',
                whiteSpace: 'nowrap',
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {formatearMoneda(saldo)}
              </Typography>
              <IconButton
                aria-label="Abrir perfil"
                size="small"
                onClick={(event) => setMenuPerfil(event.currentTarget)}
                sx={{ p: 0, ml: 0.25 }}
              >
                <Avatar sx={{ width: 29, height: 29, fontSize: '0.68rem', fontWeight: 700, bgcolor: 'background.paper', color: esNegativo ? 'error.main' : 'primary.main' }}>
                  {iniciales || 'U'}
                </Avatar>
              </IconButton>
            </Box>
          </Tooltip>
          <Menu anchorEl={menuPerfil} open={Boolean(menuPerfil)} onClose={() => setMenuPerfil(null)}>
            <Box sx={{ px: 2, py: 1, minWidth: 180 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{usuarioActual?.nombre || trabajadorActual}</Typography>
              <Typography variant="caption" color="text.secondary">{rolActual === 'manager' ? 'Gerencia' : 'Trabajador'}</Typography>
            </Box>
            <Divider />
            <MenuItem onClick={alternarModoTema}>
              <Switch size="small" checked={modo === 'dark'} sx={{ ml: -1, mr: 1 }} />
              {modo === 'dark' ? 'Modo oscuro' : 'Modo claro'}
            </MenuItem>
            <MenuItem onClick={() => { setMenuPerfil(null); setDialogoContrasena(true); }} sx={{ mx: 1, my: 0.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <KeyRound size={16} style={{ marginRight: 10 }} /> Cambiar contraseña
            </MenuItem>
            <MenuItem onClick={() => { setMenuPerfil(null); cerrarSesion(); }} sx={{ mx: 1, my: 0.5, border: 1, borderColor: 'divider', borderRadius: 1 }}>
              <LogOut size={16} style={{ marginRight: 10 }} /> Cerrar sesión
            </MenuItem>
          </Menu>
          <Dialog open={dialogoContrasena} onClose={() => setDialogoContrasena(false)} fullWidth maxWidth="xs">
            <form onSubmit={async (event) => {
              event.preventDefault();
              if (!contrasenaNueva.trim() || contrasenaNueva !== confirmacionContrasena) {
                mostrarToast('Las contraseñas no coinciden.');
                return;
              }
              try {
                await cambiarContrasena(usuarioActualId, contrasenaNueva);
                setContrasenaNueva('');
                setConfirmacionContrasena('');
                setDialogoContrasena(false);
                mostrarToast('Contraseña actualizada.');
              } catch {
                mostrarToast('No se pudo actualizar la contraseña.');
              }
            }}>
              <DialogTitle sx={{ fontWeight: 700 }}>Cambiar contraseña</DialogTitle>
              <DialogContent>
                <Stack spacing={1.5} sx={{ pt: 1 }}>
                  <TextField required autoFocus type="password" size="small" label="Nueva contraseña" value={contrasenaNueva} onChange={(event) => setContrasenaNueva(event.target.value)} />
                  <TextField required type="password" size="small" label="Confirmar contraseña" value={confirmacionContrasena} onChange={(event) => setConfirmacionContrasena(event.target.value)} />
                </Stack>
              </DialogContent>
              <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button type="button" color="inherit" onClick={() => setDialogoContrasena(false)}>Cancelar</Button>
                <Button type="submit" variant="contained">Guardar</Button>
              </DialogActions>
            </form>
          </Dialog>
        </Stack>
      </Toolbar>
    </AppBar>
  );
};
