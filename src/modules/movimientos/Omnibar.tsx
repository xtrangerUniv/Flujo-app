import React, { useState } from 'react';
import {
  Box,
  Paper,
  InputBase,
  IconButton,
  Divider,
  Select,
  MenuItem,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Typography,
  ClickAwayListener,
  Tooltip,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { FolderSearch, Folder, Calendar, X } from 'lucide-react';
import { useProyectosStore } from '../proyectos/proyectoStore';
import { useUi } from '../common/useUi';
import type { FiltroEstadoOmnibar } from './movimientoVista';
import { parsearFechaOmnibar } from '../common/fecha';
import { CalendarioGastos } from './CalendarioGastos';

export const Omnibar: React.FC = () => {
  const proyectos = useProyectosStore((state) => state.proyectos);
  const {
    textoOmnibar, modoFiltro, filtroEstado,
    actualizarTextoOmnibar, seleccionarProyectoOmnibar, seleccionarFechaOmnibar,
    limpiarOmnibar, cambiarFiltroEstado,
  } = useUi();

  const [menuAbierto, setMenuAbierto] = useState(false);
  const [enfocado, setEnfocado] = useState(false);

  const esFechaEnInput = Boolean(parsearFechaOmnibar(textoOmnibar));
  const consulta = textoOmnibar.trim().toLowerCase();

  const proyectosFiltrados = esFechaEnInput
    ? []
    : proyectos.filter(
        (p) => p.activo && !p.finalizado && (
          p.nombre.toLowerCase().includes(consulta) ||
          p.cliente.toLowerCase().includes(consulta)
        )
      );

  const mostrarLimpiar = textoOmnibar.trim().length > 0 || modoFiltro !== null;

  const manejarKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const fecha = parsearFechaOmnibar(textoOmnibar);
      if (fecha) {
        seleccionarFechaOmnibar(fecha);
        setMenuAbierto(false);
        return;
      }
      if (proyectosFiltrados.length > 0 && menuAbierto) {
        seleccionarProyectoOmnibar(proyectosFiltrados[0].nombre);
        setMenuAbierto(false);
      }
    } else if (e.key === 'Escape') {
      setMenuAbierto(false);
    }
  };

  return (
    <ClickAwayListener onClickAway={() => setMenuAbierto(false)}>
      <Box sx={{ position: 'relative', mb: 2.75 }}>
        <Paper
          elevation={0}
          sx={{
            display: 'flex',
            alignItems: 'center',
            height: 48,
            px: 1.5,
            borderRadius: 1.5,
            border: 1,
            borderColor: enfocado ? 'primary.main' : 'divider',
            boxShadow: (theme) =>
              enfocado
                ? `0 0 0 3px ${alpha(theme.palette.primary.main, 0.15)}`
                : 'none',
            transition: 'all 0.2s ease',
          }}
        >
          {/* Ícono dinámico izquierdo */}
          <Box
            sx={{
              color: modoFiltro ? 'primary.main' : 'text.secondary',
              display: 'flex',
              alignItems: 'center',
              mr: 1.25,
              flexShrink: 0,
            }}
          >
            {modoFiltro === 'date' ? (
              <Calendar size={19} />
            ) : modoFiltro === 'project' ? (
              <Folder size={19} />
            ) : (
              <FolderSearch size={19} />
            )}
          </Box>

          {/* Input principal del Omnibar */}
          <InputBase
            value={textoOmnibar}
            onFocus={() => {
              setEnfocado(true);
              if (!parsearFechaOmnibar(textoOmnibar)) {
                setMenuAbierto(true);
              }
            }}
            onBlur={() => setEnfocado(false)}
            onChange={(e) => {
              const valor = e.target.value;
              actualizarTextoOmnibar(valor);
              setMenuAbierto(!parsearFechaOmnibar(valor) && valor.trim().length > 0);
            }}
            onKeyDown={manejarKeyDown}
            placeholder="Buscar proyecto o escribir fecha (DD/MM/AA)..."
            sx={{
              flex: 1,
              fontSize: '0.88rem',
              fontWeight: 500,
              color: 'text.primary',
            }}
          />

          {/* Botón limpiar */}
          {mostrarLimpiar && (
            <Tooltip title="Limpiar filtro y ver todo">
              <IconButton
                size="small"
                onClick={() => {
                  limpiarOmnibar();
                  setMenuAbierto(false);
                }}
                sx={{ mr: 0.5, color: 'text.secondary' }}
              >
                <X size={16} />
              </IconButton>
            </Tooltip>
          )}

          <CalendarioGastos />

          <Divider orientation="vertical" flexItem sx={{ my: 1.2, mx: 1 }} />

          {/* Selector de Estado */}
          <Select
            variant="standard"
            disableUnderline
            value={filtroEstado}
            onChange={(e) => cambiarFiltroEstado(e.target.value as FiltroEstadoOmnibar)}
            sx={{
              fontSize: '0.82rem',
              fontWeight: 600,
              color: 'text.primary',
              '& .MuiSelect-select': {
                py: 0.75,
                pl: 1,
                pr: '26px !important',
                borderRadius: 1,
                '&:hover': {
                  bgcolor: 'action.hover',
                },
              },
            }}
          >
            <MenuItem value="all">Todos</MenuItem>
            <MenuItem value="pending">Pendientes</MenuItem>
            <MenuItem value="done">Con factura</MenuItem>
            <MenuItem value="none">Sin factura</MenuItem>
          </Select>
        </Paper>

        {/* Menú desplegable de autocompletado de proyectos */}
        {menuAbierto && !esFechaEnInput && proyectosFiltrados.length > 0 && (
          <Paper
            elevation={4}
            sx={{
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              right: 0,
              zIndex: 25,
              maxHeight: 250,
              overflowY: 'auto',
              borderRadius: 1.5,
            }}
          >
            <List disablePadding>
              {proyectosFiltrados.map((proyecto, index) => (
                <ListItemButton
                  key={proyecto.id}
                  selected={index === 0 && consulta.length > 0}
                  onClick={() => {
                    seleccionarProyectoOmnibar(proyecto.nombre);
                    setMenuAbierto(false);
                  }}
                  sx={{
                    py: 1.2,
                    px: 2,
                    '&.Mui-selected': {
                      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
                      color: 'primary.main',
                    },
                    '&:hover': {
                      bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
                      color: 'primary.main',
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 30, color: 'inherit' }}>
                    <Folder size={16} />
                  </ListItemIcon>
                  <ListItemText
                    primary={proyecto.nombre}
                    slotProps={{
                      primary: { sx: { fontSize: '0.86rem', fontWeight: 500 } },
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ pl: 1, ml: 1, borderLeft: 1, borderColor: 'divider', opacity: 0.72, whiteSpace: 'nowrap' }}>
                    {proyecto.cliente}
                  </Typography>
                </ListItemButton>
              ))}
            </List>
          </Paper>
        )}
      </Box>
    </ClickAwayListener>
  );
};
