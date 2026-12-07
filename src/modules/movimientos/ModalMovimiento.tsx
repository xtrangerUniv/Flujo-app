import React, { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  TextField,
  Autocomplete,
  Button,
  CircularProgress,
  IconButton,
  Stack,
  Select,
  MenuItem,
  InputAdornment,
  Paper,
  Tooltip,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import {
  X,
  Folder,
  Camera,
  FileUp,
  Maximize2,
  Trash2,
  Plus,
} from 'lucide-react';
import { useConfigStore } from '../common/configStore';
import { useMovimientosStore } from './movimientoStore';
import { useProyectosStore } from '../proyectos/proyectoStore';
import { useUsuariosStore } from '../usuarios/usuarioStore';
import { CategoryIcon } from '../common/CategoryIcon';
import type { EstadoDocumento } from '../common/flujoDb';
import { formatearFechaCorta } from '../common/formato';
import { parsearFechaOmnibar } from '../common/fecha';
import { useUi } from '../common/useUi';
import { detectarDuplicadosEntrada } from './movimientoService';
import type { PosibleDuplicado } from './movimientoService';
import { obtenerNombreProveedor } from '../proveedores/proveedorService';
import { ProveedorDialog } from '../proveedores/ProveedorDialog';
import { convertirArchivoAJpeg } from '../common/imagenes';

type CampoFormulario = 'fecha' | 'proyecto' | 'categoria' | 'monto' | 'tarjeta';

export const ModalMovimiento: React.FC = () => {
  const rolActual = useConfigStore((state) => state.rolActual);
  const trabajadorActual = useConfigStore((state) => state.trabajadorActual);

  const {
    modalAbierto, idEditando, proyectoPreseleccionado, fechaPreseleccionada,
    modoFiltro, valorFiltro, cerrarModalMovimiento, abrirFotoAmpliada, mostrarToast,
    solicitarNavegacionAGasto,
  } = useUi();

  const movimientos = useMovimientosStore((state) => state.movimientos);
  const proyectos = useProyectosStore((state) => state.proyectos);
  const categorias = useMovimientosStore((state) => state.categorias);
  const proveedores = useMovimientosStore((state) => state.proveedores);
  const tarjetas = useUsuariosStore((state) => state.tarjetas);
  const usuarios = useUsuariosStore((state) => state.usuarios);

  const guardarMovimiento = useMovimientosStore((state) => state.guardarMovimiento);
  const eliminarMovimiento = useMovimientosStore((state) => state.eliminarMovimiento);

  // Campos del formulario
  const [fecha, setFecha] = useState('');
  const [proyecto, setProyecto] = useState('');
  const [categoria, setCategoria] = useState('');
  const [monto, setMonto] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [facturaEstado, setFacturaEstado] = useState<EstadoDocumento>('none');
  const [proveedor, setProveedor] = useState('');
  const [numeroFactura, setNumeroFactura] = useState('');
  const [fotoFactura, setFotoFactura] = useState('');
  const [nombreFotoFactura, setNombreFotoFactura] = useState('');
  const [tarjetaId, setTarjetaId] = useState('');

  const [snapshotInicial, setSnapshotInicial] = useState('');
  const [confirmarSalirAbierto, setConfirmarSalirAbierto] = useState(false);
  const [confirmarEliminarAbierto, setConfirmarEliminarAbierto] = useState(false);
  const [confirmarDuplicadosAbierto, setConfirmarDuplicadosAbierto] = useState(false);
  const [duplicadosPendientes, setDuplicadosPendientes] = useState<PosibleDuplicado>({});
  const [errores, setErrores] = useState<Partial<Record<CampoFormulario, string>>>({});
  const [dialogoProveedorAbierto, setDialogoProveedorAbierto] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [procesandoFoto, setProcesandoFoto] = useState(false);

  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const inputCamaraRef = useRef<HTMLInputElement | null>(null);

  const limpiarError = (campo: CampoFormulario) => {
    setErrores((actuales) => {
      if (!actuales[campo]) return actuales;
      const siguientes = { ...actuales };
      delete siguientes[campo];
      return siguientes;
    });
  };

  const enfocarCampo = (campo: CampoFormulario) => {
    requestAnimationFrame(() => {
      const contenedor = document.getElementById(`campo-${campo}`);
      contenedor?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      contenedor?.querySelector<HTMLElement>('input, button, [role="combobox"]')?.focus();
    });
  };

  const cerrarFormulario = () => {
    setErrores({});
    cerrarModalMovimiento();
  };

  const validarCampos = (): boolean => {
    const siguientes: Partial<Record<CampoFormulario, string>> = {};
    if (!parsearFechaOmnibar(fecha)) siguientes.fecha = 'Ingresa una fecha válida en formato DD/MM/AAAA.';
    const proyectoExiste = proyectos.some((item) =>
      item.nombre.toLocaleLowerCase('es-EC') === proyecto.trim().toLocaleLowerCase('es-EC') &&
      ((item.activo && !item.finalizado) || item.nombre === movimientos.find((m) => m.id === idEditando)?.proyecto)
    );
    if (!proyectoExiste) siguientes.proyecto = 'Selecciona un proyecto disponible de la lista.';
    if (!categoriasVisibles.some((item) => item.nombre.toLocaleLowerCase('es-EC') === categoria.trim().toLocaleLowerCase('es-EC'))) {
      siguientes.categoria = 'Selecciona una categoría de la lista.';
    }
    if (!Number.isFinite(Number(monto)) || Number(monto) <= 0) siguientes.monto = 'Ingresa un monto mayor que cero.';
    if (!tarjetasDisponibles.length) siguientes.tarjeta = 'No hay una cuenta activa disponible para este movimiento.';

    setErrores(siguientes);
    const primerCampo = (Object.keys(siguientes) as CampoFormulario[])[0];
    if (primerCampo) enfocarCampo(primerCampo);
    return !primerCampo;
  };

  const construirSnapshot = (datos: {
    fecha: string;
    proyecto: string;
    categoria: string;
    monto: string;
    descripcion: string;
    facturaEstado: EstadoDocumento;
    proveedor: string;
    numeroFactura: string;
    fotoFactura: string;
    tarjetaId?: string;
  }) => JSON.stringify(datos);

  useEffect(() => {
    if (!modalAbierto) return;

    if (idEditando) {
      const item = movimientos.find((m) => m.id === idEditando);
      if (item) {
        const estadoInicial = {
          fecha: formatearFechaCorta(item.fecha),
          proyecto: item.proyecto,
          categoria: item.categoria,
          monto: String(item.monto),
          descripcion: item.descripcion,
          facturaEstado: item.facturaEstado,
          proveedor: item.proveedor || '',
          numeroFactura: item.numeroFactura || '',
          fotoFactura: item.fotoFactura || '',
          tarjetaId: item.tarjetaId || '',
        };
        setFecha(estadoInicial.fecha);
        setProyecto(estadoInicial.proyecto);
        setCategoria(estadoInicial.categoria);
        setMonto(estadoInicial.monto);
        setDescripcion(estadoInicial.descripcion);
        setFacturaEstado(estadoInicial.facturaEstado);
        setProveedor(estadoInicial.proveedor);
        setNumeroFactura(estadoInicial.numeroFactura);
        setFotoFactura(estadoInicial.fotoFactura);
        setNombreFotoFactura(
          item.nombreFotoFactura || (item.fotoFactura ? 'Factura adjunta' : '')
        );
        setTarjetaId(estadoInicial.tarjetaId);
        setSnapshotInicial(construirSnapshot(estadoInicial));
      }
    } else {
      const hoy = new Date();
      const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
      const fechaDefaultIso =
        fechaPreseleccionada ||
        (modoFiltro === 'date' && valorFiltro ? valorFiltro : fechaHoy);
      const fechaDefault = formatearFechaCorta(fechaDefaultIso);
      const proyectoDefault =
        proyectoPreseleccionado ||
        (modoFiltro === 'project' &&
        proyectos.some((p) => p.nombre === valorFiltro)
          ? valorFiltro
          : '');

      const estadoInicial = {
        fecha: fechaDefault,
        proyecto: proyectoDefault,
        categoria: '',
        monto: '',
        descripcion: '',
        facturaEstado: 'none' as EstadoDocumento,
        proveedor: '',
        numeroFactura: '',
        fotoFactura: '',
      };
      setFecha(estadoInicial.fecha);
      setProyecto(estadoInicial.proyecto);
      setCategoria(estadoInicial.categoria);
      setMonto(estadoInicial.monto);
      setDescripcion(estadoInicial.descripcion);
      setFacturaEstado(estadoInicial.facturaEstado);
      setProveedor(estadoInicial.proveedor);
      setNumeroFactura(estadoInicial.numeroFactura);
      setFotoFactura(estadoInicial.fotoFactura);
      setNombreFotoFactura('');
      setTarjetaId('');
      setSnapshotInicial(construirSnapshot(estadoInicial));
    }
  }, [
    modalAbierto,
    idEditando,
    movimientos,
    fechaPreseleccionada,
    proyectoPreseleccionado,
    modoFiltro,
    valorFiltro,
    proyectos,
  ]);

  const snapshotActual = construirSnapshot({
    fecha,
    proyecto,
    categoria,
    monto,
    descripcion,
    facturaEstado,
    proveedor,
    numeroFactura,
    fotoFactura,
    tarjetaId,
  });

  const hayCambios = !idEditando || snapshotActual !== snapshotInicial;

  const categoriaSeleccionadaObj = categorias.find(
    (c) => c.nombre.toLowerCase() === categoria.trim().toLowerCase()
  );
  const esIngreso = categoriaSeleccionadaObj?.tipo === 'income';
  const usuarioActual = usuarios.find((usuario) => usuario.nombre === trabajadorActual);
  const tarjetasUsuario = tarjetas.filter((tarjeta) => tarjeta.usuarioId === usuarioActual?.id && tarjeta.activo);
  const tarjetasDisponibles = esIngreso ? tarjetas.filter((tarjeta) => tarjeta.activo) : tarjetasUsuario;
  const categoriasVisibles = rolActual === 'manager'
    ? categorias
    : categorias.filter((item) => item.tipo !== 'income');

  const manejarCambioCategoria = (nuevoValor: string) => {
    setCategoria(nuevoValor);
    limpiarError('categoria');
    const encontrada = categorias.find(
      (c) => c.nombre.toLowerCase() === nuevoValor.trim().toLowerCase()
    );
    if (encontrada?.tipo === 'income') {
      setFacturaEstado('none');
      if (!tarjetas.some((tarjeta) => tarjeta.id === tarjetaId && tarjeta.activo)) {
        setTarjetaId(tarjetas.find((tarjeta) => tarjeta.activo)?.id || '');
      }
    } else {
      const tieneDatosFactura = Boolean(proveedor.trim() || numeroFactura.trim() || fotoFactura);
      if (tieneDatosFactura) {
        setFacturaEstado('done');
      } else {
        setFacturaEstado(encontrada?.necesitaFacturaPorDefecto ? 'done' : 'none');
      }
      if (encontrada && tarjetasUsuario.length > 1) {
        const contador = new Map<string, number>();
        movimientos.forEach((movimiento) => {
          if (movimiento.persona === trabajadorActual && movimiento.categoria === encontrada.nombre && movimiento.tarjetaId) {
            contador.set(movimiento.tarjetaId, (contador.get(movimiento.tarjetaId) || 0) + 1);
          }
        });
        const tarjetaUsada = [...contador.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
        setTarjetaId(tarjetasUsuario.some((tarjeta) => tarjeta.id === tarjetaUsada)
          ? tarjetaUsada || ''
          : tarjetasUsuario[0].id);
      }
    }
  };

  const manejarSubidaFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    if (procesandoFoto) return;
    setProcesandoFoto(true);
    try {
      const resultado = await convertirArchivoAJpeg(archivo);
      setFotoFactura(resultado.dataUrl);
      setNombreFotoFactura(resultado.nombre);
    } catch (error) {
      console.error('No se pudo procesar la foto de factura:', error);
      const codigo = error instanceof Error ? error.message : '';
      mostrarToast(codigo === 'IMAGEN_ORIGINAL_DEMASIADO_GRANDE'
        ? 'El archivo original debe pesar 20 MB o menos.'
        : codigo === 'FORMATO_IMAGEN_INVALIDO'
          ? 'Elige una imagen o un archivo PDF.'
          : 'No se pudo convertir el archivo a JPG. Prueba con otra foto o PDF.');
    } finally {
      setProcesandoFoto(false);
    }
  };

  const intentarCerrarModal = () => {
    if (idEditando && snapshotActual !== snapshotInicial) {
      setConfirmarSalirAbierto(true);
      return;
    }
    cerrarFormulario();
  };

  const guardarEntrada = async (): Promise<boolean> => {
    if (guardando) return false;
    setGuardando(true);
    try {
      const movimientoGuardadoId = await guardarMovimiento({
        id: idEditando || undefined,
        fecha: parsearFechaOmnibar(fecha) || '',
        proyecto,
        categoria,
        monto: Number(monto),
        descripcion,
        facturaEstado,
        proveedor,
        numeroFactura,
        fotoFactura,
        nombreFotoFactura,
        tarjetaId,
      }, rolActual, trabajadorActual);
      cerrarFormulario();
      mostrarToast(idEditando ? 'Registro actualizado.' : 'Gasto registrado.');
      if (!idEditando) solicitarNavegacionAGasto(movimientoGuardadoId, proyecto);
      return true;
    } catch (error) {
      const codigo = error instanceof Error ? error.message : '';
      const erroresServicio: Record<string, { campo: CampoFormulario; mensaje: string }> = {
        FECHA_REQUERIDA: { campo: 'fecha', mensaje: 'Ingresa una fecha válida en formato DD/MM/AAAA.' },
        FECHA_INVALIDA: { campo: 'fecha', mensaje: 'La fecha no existe. Revisa el día, mes y año.' },
        PROYECTO_INVALIDO: { campo: 'proyecto', mensaje: 'Selecciona un proyecto disponible de la lista.' },
        CATEGORIA_REQUERIDA: { campo: 'categoria', mensaje: 'Selecciona una categoría.' },
        CATEGORIA_INVALIDA: { campo: 'categoria', mensaje: 'Selecciona una categoría disponible de la lista.' },
        MONTO_INVALIDO: { campo: 'monto', mensaje: 'Ingresa un monto mayor que cero.' },
        TARJETA_REQUERIDA: { campo: 'tarjeta', mensaje: 'No hay una cuenta activa disponible para este movimiento.' },
        TARJETA_INVALIDA: { campo: 'tarjeta', mensaje: 'Selecciona una cuenta propia activa.' },
      };
      const errorCampo = erroresServicio[codigo];
      if (errorCampo) {
        setErrores((actuales) => ({ ...actuales, [errorCampo.campo]: errorCampo.mensaje }));
        enfocarCampo(errorCampo.campo);
      } else if (codigo === 'INGRESO_NO_PERMITIDO') {
        mostrarToast('Solo gerencia puede registrar ingresos de proyecto.');
      } else {
        mostrarToast('No se pudo guardar el movimiento. Inténtalo de nuevo.');
      }
      return false;
    } finally {
      setGuardando(false);
    }
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validarCampos()) return;
    if (categoriaSeleccionadaObj?.tipo === 'expense') {
      const entrada = {
        fecha: parsearFechaOmnibar(fecha) || '',
        proyecto,
        categoria,
        monto: Number(monto),
        facturaEstado,
        proveedor,
        numeroFactura,
      };
      const duplicados = detectarDuplicadosEntrada(entrada, movimientos, idEditando || undefined);
      if (duplicados.gasto || duplicados.factura) {
        setDuplicadosPendientes(duplicados);
        setConfirmarDuplicadosAbierto(true);
        return;
      }
    }
    await guardarEntrada();
  };

  return (
    <>
      <Dialog
        open={modalAbierto}
        fullWidth
        maxWidth="xs"
        slotProps={{
          paper: {
            sx: {
              maxWidth: 500,
              width: '100%',
              borderRadius: 2,
              m: 2,
              height: { xs: '85vh', sm: 'auto' },
              maxHeight: { xs: '85vh', sm: 'calc(100% - 64px)' },
              display: 'flex',
            },
          },
        }}
        onClose={guardando ? undefined : intentarCerrarModal}
      >
        <Box
          component="form"
          onSubmit={manejarSubmit}
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%', flex: 1 }}
        >
          {/* Cabecera con botón "X" (sin botón Cancelar en el footer) */}
          <DialogTitle
            sx={{
              px: 2.75,
              py: 2,
              borderBottom: 1,
              borderColor: 'divider',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Typography component="span" variant="h6" sx={{ fontWeight: 700, fontSize: '1.05rem' }}>
              {idEditando ? 'Editar registro' : esIngreso ? 'Nuevo ingreso' : 'Nuevo gasto'}
            </Typography>
            <IconButton
              size="small"
              onClick={intentarCerrarModal}
              disabled={guardando}
              aria-label="Cerrar"
              sx={{ color: 'text.secondary', borderRadius: 1 }}
            >
              <X size={20} />
            </IconButton>
          </DialogTitle>

          <DialogContent sx={{ px: 2.75, py: 2.5, flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain' }}>
            <Stack spacing={2}>
              {/* 1. Fecha al inicio */}
              <Box id="campo-fecha">
                <Typography
                  component="label"
                  htmlFor="campo-fecha"
                  variant="caption"
                  sx={{
                    display: 'block',
                    fontWeight: 600,
                    color: 'text.secondary',
                    mb: 0.75,
                  }}
                >
                  Fecha *
                </Typography>
                <TextField
                  id="campo-fecha"
                  type="text"
                  size="small"
                  fullWidth
                  required
                  value={fecha}
                  placeholder="DD/MM/AAAA"
                  error={Boolean(errores.fecha)}
                  helperText={errores.fecha}
                  onChange={(e) => {
                    setFecha(e.target.value);
                    limpiarError('fecha');
                  }}
                />
              </Box>

              {/* 2. Proyecto al inicio (Autocomplete buscable) */}
              <Box id="campo-proyecto">
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    fontWeight: 600,
                    color: 'text.secondary',
                    mb: 0.75,
                  }}
                >
                  Proyecto *
                </Typography>
                <Autocomplete
                  freeSolo
                  options={proyectos.filter((p) => (p.activo && !p.finalizado) || p.nombre === proyecto).map((p) => p.nombre)}
                  value={proyecto}
                  onInputChange={(_, nuevoVal) => {
                    setProyecto(nuevoVal);
                    limpiarError('proyecto');
                  }}
                  onChange={(_, nuevoVal) => {
                    setProyecto(nuevoVal || '');
                    limpiarError('proyecto');
                  }}
                  renderOption={(props, opcion) => {
                    const meta = proyectos.find((p) => p.nombre === opcion);
                    return (
                      <Box
                        component="li"
                        {...props}
                        key={opcion}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          width: '100%',
                          py: 1,
                        }}
                      >
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Folder size={15} />
                          <Typography variant="body2" sx={{ fontSize: '0.84rem' }}>
                            {opcion}
                          </Typography>
                        </Stack>
                        {meta && (
                          <Typography variant="caption" color="text.secondary" sx={{ pl: 1, ml: 1, borderLeft: 1, borderColor: 'divider', opacity: 0.72, whiteSpace: 'nowrap' }}>
                            {meta.cliente}
                          </Typography>
                        )}
                      </Box>
                    );
                  }}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      size="small"
                      placeholder="Escribe o selecciona un proyecto..."
                      required
                      error={Boolean(errores.proyecto)}
                      helperText={errores.proyecto}
                    />
                  )}
                />
              </Box>

              {/* 3. Categoría junto al Monto (Monto alineado a la derecha) */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '1.25fr 0.95fr',
                  gap: 1.5,
                  alignItems: 'start',
                }}
              >
                <Box id="campo-categoria">
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontWeight: 600,
                      color: 'text.secondary',
                      mb: 0.75,
                    }}
                  >
                    Categoría *
                  </Typography>
                  <Autocomplete
                    freeSolo
                    options={categoriasVisibles.map((c) => c.nombre)}
                    value={categoria}
                    onInputChange={(_, nuevoVal) => manejarCambioCategoria(nuevoVal)}
                    onChange={(_, nuevoVal) => manejarCambioCategoria(nuevoVal || '')}
                    renderOption={(props, opcion) => {
                      const catObj = categorias.find((c) => c.nombre === opcion);
                      return (
                        <Box
                          component="li"
                          {...props}
                          key={opcion}
                          sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            width: '100%',
                            py: 0.9,
                          }}
                        >
                          <Stack direction="row" spacing={1.1} sx={{ alignItems: 'center' }}>
                            <CategoryIcon categoria={opcion} size={16} />
                            <Typography variant="body2" sx={{ fontSize: '0.84rem' }}>
                              {opcion}
                            </Typography>
                          </Stack>
                          <Typography variant="caption" color="text.secondary" sx={{ pl: 1, ml: 'auto', opacity: 0.72, whiteSpace: 'nowrap', minWidth: 42, textAlign: 'right' }}>
                            {catObj?.tipo === 'income' ? 'Ingreso' : 'Gasto'}
                          </Typography>
                        </Box>
                      );
                    }}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        placeholder="Elegir categoría..."
                        required
                        error={Boolean(errores.categoria)}
                        helperText={errores.categoria}
                        slotProps={{
                          ...params.slotProps,
                          input: {
                            ...params.slotProps.input,
                            startAdornment: (
                              <>
                                <InputAdornment position="start" sx={{ color: 'text.secondary', pl: 0.5 }}>
                                  <CategoryIcon categoria={categoria} size={16} />
                                </InputAdornment>
                                {params.slotProps.input.startAdornment}
                              </>
                            ),
                          },
                        }}
                      />
                    )}
                  />
                </Box>

                <Box id="campo-monto">
                  <Typography
                    component="label"
                    htmlFor="campo-monto"
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontWeight: 600,
                      color: 'text.secondary',
                      mb: 0.75,
                    }}
                  >
                    Monto *
                  </Typography>
                  <TextField
                    id="campo-monto"
                    type="number"
                    size="small"
                    fullWidth
                    required
                    placeholder="0.00"
                    value={monto}
                    error={Boolean(errores.monto)}
                    helperText={errores.monto}
                    onChange={(e) => {
                      setMonto(e.target.value);
                      limpiarError('monto');
                    }}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 600, color: 'text.secondary' }}
                            >
                              $
                            </Typography>
                          </InputAdornment>
                        ),
                      },
                      htmlInput: {
                        step: '0.01',
                        min: '0.01',
                        style: {
                          textAlign: 'right',
                          fontWeight: 700,
                          fontVariantNumeric: 'tabular-nums',
                        },
                      },
                    }}
                  />
                </Box>
              </Box>

              {tarjetasDisponibles.length > 1 && (
                <Box id="campo-tarjeta">
                  <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, color: 'text.secondary', mb: 0.75 }}>
                    {esIngreso ? 'Recibir en' : 'Cuenta para pagar'}
                  </Typography>
                  <Select size="small" fullWidth value={tarjetaId || tarjetasDisponibles[0]?.id || ''} error={Boolean(errores.tarjeta)} onChange={(e) => {
                    setTarjetaId(e.target.value);
                    limpiarError('tarjeta');
                  }}>
                    {tarjetasDisponibles.map((tarjeta) => (
                      <MenuItem key={tarjeta.id} value={tarjeta.id}>
                        {tarjeta.nombre}
                      </MenuItem>
                    ))}
                  </Select>
                  {errores.tarjeta && <Typography variant="caption" color="error">{errores.tarjeta}</Typography>}
                </Box>
              )}
              {tarjetasDisponibles.length === 0 && (
                <Box id="campo-tarjeta">
                  <Typography variant="body2" color={errores.tarjeta ? 'error.main' : 'text.secondary'}>
                    {errores.tarjeta || 'No tienes una cuenta activa disponible para pagar este movimiento.'}
                  </Typography>
                </Box>
              )}

              {/* Descripción (Opcional; si se deja vacía queda como Pendiente) */}
              <Box>
                <Typography
                  component="label"
                  htmlFor="campo-descripcion"
                  variant="caption"
                  sx={{
                    display: 'block',
                    fontWeight: 600,
                    color: 'text.secondary',
                    mb: 0.75,
                  }}
                >
                  Descripción{['Bebida', 'Materiales', 'Servicios'].includes(categoriaSeleccionadaObj?.nombre || '') ? ' · pendiente si falta' : ''}
                </Typography>
                <TextField
                  id="campo-descripcion"
                  size="small"
                  fullWidth
                  placeholder="Ej. Choa, taxi a terminal, almuerzo..."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                />
              </Box>

              {/* Sección Documento / Factura (Solo para Gastos) */}
              {!esIngreso && (
                <Paper
                  elevation={0}
                  sx={{
                    p: 1.85,
                    bgcolor: (theme) => alpha(theme.palette.text.primary, 0.025),
                    borderRadius: 1.5,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      display: 'block',
                      fontWeight: 600,
                      color: 'text.secondary',
                      mb: 1.1,
                    }}
                  >
                    Documento
                  </Typography>

                  <Stack direction="row" spacing={1}>
                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      onClick={() => setFacturaEstado('none')}
                      sx={{
                        py: 0.9,
                        fontSize: '0.78rem',
                        bgcolor: (theme) =>
                          facturaEstado === 'none'
                            ? alpha(theme.palette.primary.main, 0.12)
                            : 'background.paper',
                        borderColor:
                          facturaEstado === 'none' ? 'primary.main' : 'divider',
                        color:
                          facturaEstado === 'none'
                            ? 'primary.main'
                            : 'text.secondary',
                        '&:hover': {
                          borderColor: 'primary.main',
                        },
                      }}
                    >
                      Sin factura
                    </Button>

                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      onClick={() => setFacturaEstado('done')}
                      sx={{
                        py: 0.9,
                        fontSize: '0.78rem',
                        bgcolor: (theme) =>
                          facturaEstado === 'done'
                            ? alpha(theme.palette.primary.main, 0.12)
                            : 'background.paper',
                        borderColor:
                          facturaEstado === 'done' ? 'primary.main' : 'divider',
                        color:
                          facturaEstado === 'done'
                            ? 'primary.main'
                            : 'text.secondary',
                        '&:hover': {
                          borderColor: 'primary.main',
                        },
                      }}
                    >
                      Con factura
                    </Button>
                  </Stack>

                  {facturaEstado === 'done' && (
                    <Stack
                      spacing={1.6}
                      sx={{
                        mt: 1.8,
                        pt: 1.8,
                        borderTop: 1,
                        borderColor: 'divider',
                      }}
                    >
                      {/* Proveedor con Autocomplete buscable */}
                      <Box>
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            fontWeight: 600,
                            color: 'text.secondary',
                            mb: 0.6,
                          }}
                        >
                          Proveedor{' '}
                          <Typography
                            component="span"
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontWeight: 400 }}
                          >
                            
                          </Typography>
                        </Typography>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'flex-start' }}>
                          <Autocomplete
                            freeSolo
                            options={proveedores}
                            value={proveedor}
                            getOptionLabel={(opcion) =>
                              typeof opcion === 'string' ? opcion : obtenerNombreProveedor(opcion)
                            }
                            isOptionEqualToValue={(opcion, valor) =>
                              typeof valor !== 'string' && opcion.id === valor.id
                            }
                            filterOptions={(opciones, { inputValue }) => {
                              const consulta = inputValue
                                .normalize('NFD')
                                .replace(/[\u0300-\u036f]/g, '')
                                .toLocaleLowerCase('es-EC')
                                .trim();
                              if (!consulta) return opciones;
                              return opciones.filter((opcion) =>
                                [opcion.nombreComercial, opcion.ruc, opcion.razonSocial]
                                  .some((dato) => (dato || '')
                                    .normalize('NFD')
                                    .replace(/[\u0300-\u036f]/g, '')
                                    .toLocaleLowerCase('es-EC')
                                    .includes(consulta))
                              );
                            }}
                            onInputChange={(_, nuevoVal) => setProveedor(nuevoVal)}
                            onChange={(_, nuevoVal) => {
                              setProveedor(
                                typeof nuevoVal === 'string'
                                  ? nuevoVal
                                  : nuevoVal
                                    ? obtenerNombreProveedor(nuevoVal)
                                    : ''
                              );
                            }}
                            renderOption={(props, opcion) => (
                              <Box
                                component="li"
                                {...props}
                                key={opcion.id}
                                sx={{ display: 'block', minWidth: 0, py: 0.75 }}
                              >
                                <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                                  {opcion.nombreComercial || 'Sin nombre comercial'}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }} noWrap>
                                  {[
                                    opcion.ruc && `RUC ${opcion.ruc}`,
                                    opcion.razonSocial && `Razón social ${opcion.razonSocial}`,
                                  ].filter(Boolean).join(' · ')}
                                </Typography>
                              </Box>
                            )}
                            renderInput={(params) => (
                              <TextField
                                {...params}
                                size="small"
                                placeholder="Escribe para buscar o elegir proveedor..."
                                sx={{ bgcolor: 'background.paper' }}
                              />
                            )}
                            sx={{ flex: 1, minWidth: 0 }}
                          />
                          <Tooltip title="Agregar proveedor">
                            <IconButton
                              aria-label="Agregar proveedor"
                              onClick={() => setDialogoProveedorAbierto(true)}
                              sx={{
                                width: 40,
                                height: 40,
                                flexShrink: 0,
                                border: 1,
                                borderColor: 'divider',
                                borderRadius: 1,
                                color: 'primary.main',
                              }}
                            >
                              <Plus size={19} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </Box>

                      {/* N° de Factura / Secuencial */}
                      <Box>
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            fontWeight: 600,
                            color: 'text.secondary',
                            mb: 0.6,
                          }}
                        >
                          N° de factura / Secuencial{' '}
                          
                        </Typography>
                        <TextField
                          size="small"
                          fullWidth
                          placeholder="Ej. 2244"
                          value={numeroFactura}
                          onChange={(e) =>
                            setNumeroFactura(
                              e.target.value.replace(/\D/g, '').slice(0, 15)
                            )
                          }
                          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
                          sx={{ bgcolor: 'background.paper' }}
                        />
                      </Box>

                      {/* Foto de Factura con Visualización Real */}
                      <Box>
                        <Typography
                          variant="caption"
                          sx={{
                            display: 'block',
                            fontWeight: 600,
                            color: 'text.secondary',
                            mb: 0.6,
                          }}
                        >
                          Foto de factura{' '}
                          <Typography
                            component="span"
                            variant="caption"
                            color="text.secondary"
                            sx={{ fontWeight: 400 }}
                          >
                            (opcional)
                          </Typography>
                        </Typography>

                        <input
                          ref={inputFotoRef}
                          type="file"
                          accept="image/*,application/pdf,.pdf"
                          style={{ display: 'none' }}
                          onChange={manejarSubidaFoto}
                        />
                        <input
                          ref={inputCamaraRef}
                          type="file"
                          accept="image/*"
                          capture="environment"
                          style={{ display: 'none' }}
                          onChange={manejarSubidaFoto}
                        />

                        {!fotoFactura ? (
                          <Stack direction="row" spacing={1}>
                            {procesandoFoto ? (
                              <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary', py: 1 }}>
                                <CircularProgress size={18} />
                                <Typography variant="body2">Convirtiendo a JPG...</Typography>
                              </Stack>
                            ) : (
                              <>
                                <Button
                                  fullWidth
                                  variant="outlined"
                                  startIcon={<Camera size={18} />}
                                  onClick={() => inputCamaraRef.current?.click()}
                                  sx={{ minWidth: 0, py: 1.1 }}
                                >
                                  Tomar foto
                                </Button>
                                <Button
                                  fullWidth
                                  variant="outlined"
                                  startIcon={<FileUp size={18} />}
                                  onClick={() => inputFotoRef.current?.click()}
                                  sx={{ minWidth: 0, py: 1.1 }}
                                >
                                  Subir archivo
                                </Button>
                              </>
                            )}
                          </Stack>
                        ) : (
                          <Paper
                            elevation={0}
                            sx={{
                              overflow: 'hidden',
                              borderRadius: 1.25,
                              bgcolor: 'background.paper',
                            }}
                          >
                            <Box
                              onClick={() => abrirFotoAmpliada(fotoFactura)}
                              sx={{
                                width: '100%',
                                maxHeight: 200,
                                overflow: 'hidden',
                                bgcolor: (theme) =>
                                  alpha(theme.palette.text.primary, 0.04),
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'zoom-in',
                              }}
                            >
                              <Box
                                component="img"
                                src={fotoFactura}
                                alt="Vista previa de factura"
                                sx={{
                                  width: '100%',
                                  maxHeight: 200,
                                  objectFit: 'contain',
                                  display: 'block',
                                }}
                              />
                            </Box>

                            <Stack
                              direction="row"
                              sx={{
                                px: 1.5,
                                py: 1,
                                borderTop: 1,
                                borderColor: 'divider',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                              }}
                            >
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                noWrap
                                sx={{ maxWidth: 150 }}
                              >
                                {nombreFotoFactura || 'Factura adjunta'}
                              </Typography>

                              <Stack direction="row" spacing={0.75}>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<Maximize2 size={12} />}
                                  onClick={() => abrirFotoAmpliada(fotoFactura)}
                                  sx={{
                                    py: 0.35,
                                    px: 1,
                                    fontSize: '0.72rem',
                                    color: 'text.secondary',
                                    borderColor: 'divider',
                                  }}
                                >
                                  Ampliar
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  onClick={() => inputFotoRef.current?.click()}
                                  sx={{
                                    py: 0.35,
                                    px: 1,
                                    fontSize: '0.72rem',
                                    color: 'text.secondary',
                                    borderColor: 'divider',
                                  }}
                                >
                                  Cambiar
                                </Button>
                                <IconButton
                                  size="small"
                                  color="error"
                                  onClick={() => {
                                    setFotoFactura('');
                                    setNombreFotoFactura('');
                                    if (inputFotoRef.current) {
                                      inputFotoRef.current.value = '';
                                    }
                                  }}
                                  sx={{
                                    border: 1,
                                    borderColor: (theme) =>
                                      alpha(theme.palette.error.main, 0.3),
                                    borderRadius: 1,
                                    p: 0.5,
                                  }}
                                >
                                  <Trash2 size={14} />
                                </IconButton>
                              </Stack>
                            </Stack>
                          </Paper>
                        )}
                      </Box>
                    </Stack>
                  )}
                </Paper>
              )}
            </Stack>
          </DialogContent>

          {/* Footer sin botón Cancelar (se usa la X superior) */}
          <DialogActions
            sx={{
              px: 2.75,
              py: 1.75,
              borderTop: 1,
              borderColor: 'divider',
              bgcolor: (theme) => alpha(theme.palette.text.primary, 0.02),
              display: 'flex',
              justifyContent: 'flex-end',
            }}
          >
            {idEditando && (
              <Button
                type="button"
                color="error"
                variant="outlined"
                onClick={() => setConfirmarEliminarAbierto(true)}
                disabled={guardando || eliminando}
                sx={{
                  mr: 'auto',
                  bgcolor: (theme) => alpha(theme.palette.error.main, 0.08),
                  borderColor: (theme) => alpha(theme.palette.error.main, 0.3),
                }}
              >
                Eliminar
              </Button>
            )}

            {hayCambios && (
              <Button type="submit" variant="contained" color="primary" disabled={guardando || procesandoFoto}>
                {guardando ? <CircularProgress size={20} color="inherit" /> : 'Guardar'}
              </Button>
            )}
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={confirmarDuplicadosAbierto} onClose={guardando ? undefined : () => setConfirmarDuplicadosAbierto(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {duplicadosPendientes.factura && duplicadosPendientes.gasto
            ? 'Posible gasto y factura duplicados'
            : duplicadosPendientes.factura
              ? 'Posible factura duplicada'
              : 'Posible gasto duplicado'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1}>
            {duplicadosPendientes.gasto && (
              <Typography variant="body2">
                Hay un gasto con la misma categoría, proyecto, fecha y monto. ¿Deseas guardarlo de todos modos?
              </Typography>
            )}
            {duplicadosPendientes.factura && (
              <Typography variant="body2">
                Ya registraste una factura del mismo proveedor y número el {formatearFechaCorta(duplicadosPendientes.factura.fecha)}. ¿Deseas continuar?
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConfirmarDuplicadosAbierto(false)} disabled={guardando}>Volver</Button>
          <Button variant="contained" onClick={async () => {
            if (await guardarEntrada()) setConfirmarDuplicadosAbierto(false);
          }} disabled={guardando}>
            {guardando ? <CircularProgress size={20} color="inherit" /> : 'Sí, guardar'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo de confirmación para descartar cambios sin guardar */}
      <Dialog
        open={confirmarSalirAbierto}
        onClose={() => setConfirmarSalirAbierto(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem', pb: 1 }}>
          Cambios sin guardar
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Tienes cambios sin guardar. ¿Estás seguro de salir y descartar los cambios?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2 }}>
          <Button onClick={() => setConfirmarSalirAbierto(false)} color="inherit">
            Volver
          </Button>
          <Button
            variant="contained"
            color="primary"
            onClick={() => {
              setConfirmarSalirAbierto(false);
              cerrarFormulario();
            }}
          >
            Salir sin guardar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Diálogo de confirmación para borrado lógico */}
      <Dialog
        open={confirmarEliminarAbierto}
        onClose={eliminando ? undefined : () => setConfirmarEliminarAbierto(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, fontSize: '1rem', pb: 1 }}>
          Eliminar movimiento
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            ¿Estás seguro de eliminar este registro?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2.5, pb: 2 }}>
          <Button onClick={() => setConfirmarEliminarAbierto(false)} color="inherit" disabled={eliminando}>
            Volver
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={eliminando}
            onClick={async () => {
              if (!idEditando || eliminando) return;
              setEliminando(true);
              try {
                await eliminarMovimiento(idEditando);
                setConfirmarEliminarAbierto(false);
                cerrarFormulario();
                mostrarToast('Registro eliminado.');
              } catch (error) {
                console.error('No se pudo eliminar el movimiento:', error);
                mostrarToast('No se pudo eliminar el registro. Inténtalo nuevamente.');
              } finally {
                setEliminando(false);
              }
            }}
          >
            {eliminando ? <CircularProgress size={20} color="inherit" /> : 'Eliminar'}
          </Button>
        </DialogActions>
      </Dialog>
      {dialogoProveedorAbierto && (
        <ProveedorDialog
          proveedor={null}
          onClose={() => setDialogoProveedorAbierto(false)}
          onSaved={(datos) => {
            setProveedor(
              datos.nombreComercial.trim() ||
              datos.razonSocial.trim() ||
              datos.ruc.trim()
            );
            setDialogoProveedorAbierto(false);
          }}
        />
      )}
    </>
  );
};
