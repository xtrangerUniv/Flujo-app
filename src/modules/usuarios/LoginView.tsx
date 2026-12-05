import React, { useState } from 'react';
import { Box, Button, CircularProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { useConfigStore } from '../common/configStore';
import { dbIniciarSesion } from '../common/flujoDb';
import { useUi } from '../common/useUi';

export const LoginView: React.FC<{ onLoginStart: () => void }> = ({ onLoginStart }) => {
  const iniciarSesion = useConfigStore((state) => state.iniciarSesion);
  const { cambiarVista, setCargando } = useUi();
  const [nombre, setNombre] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ingresar = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setEnviando(true);
    onLoginStart();
    try {
      const usuario = await dbIniciarSesion(nombre, contrasena);
      setCargando(true);
      iniciarSesion(usuario);
      cambiarVista(usuario.rol === 'manager' ? 'SALDOS_EQUIPO' : 'GASTOS');
    } catch (error) {
      console.error('Error al iniciar sesión:', error);
      setError(error instanceof Error && error.message === 'SUPABASE_CONFIGURACION_REQUERIDA'
        ? 'Falta configurar la conexión con la base de datos.'
        : 'No se pudo iniciar sesión. Revisa tu usuario y contraseña o intenta más tarde.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', px: 2, bgcolor: 'background.default' }}>
      <Paper component="form" onSubmit={ingresar} elevation={0} sx={{ width: '100%', maxWidth: 380, p: { xs: 3, sm: 4 } }}>
        <Stack spacing={2.25}>
          <Box>
            <Box sx={{ width: 38, height: 38, borderRadius: 1, bgcolor: 'primary.main', color: 'primary.contrastText', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.8rem', mb: 2 }}>SKC</Box>
            <Typography variant="h5" sx={{ fontWeight: 750 }}>Flujo SKC</Typography>
          </Box>
          <TextField autoFocus required label="Usuario" value={nombre} onChange={(event) => setNombre(event.target.value)} />
          <TextField required type="password" label="Contraseña" value={contrasena} onChange={(event) => setContrasena(event.target.value)} />
          {error && <Typography color="error" variant="body2">{error}</Typography>}
          <Button type="submit" variant="contained" size="large" disabled={enviando}>
            {enviando ? <CircularProgress size={22} color="inherit" /> : 'Ingresar'}
          </Button>
        </Stack>
      </Paper>
    </Box>
  );
};
