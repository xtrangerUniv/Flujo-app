interface RespuestaFuncion {
  error?: string;
  message?: string;
  [key: string]: unknown;
}

const obtenerConfiguracion = () => {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) throw new Error('SUPABASE_CONFIGURACION_REQUERIDA');
  return { url: url.replace(/\/+$/, ''), publishableKey };
};

const CLAVE_TOKEN_SESION = 'flujo_skc_token_sesion';
const CLAVE_USUARIO_SESION = 'flujo_skc_usuario_sesion';

export interface UsuarioSesionGuardada {
  id: string;
  nombre: string;
  rol: 'worker' | 'manager';
  activo: boolean;
}

const leerTokenSesion = (): string => {
  try {
    return localStorage.getItem(CLAVE_TOKEN_SESION) || '';
  } catch (error) {
    console.error('No se pudo leer la sesión guardada:', error);
    return '';
  }
};

let tokenSesion = leerTokenSesion();

export const establecerTokenSesion = (token: string): void => {
  tokenSesion = token;
  try {
    localStorage.setItem(CLAVE_TOKEN_SESION, token);
  } catch (error) {
    console.error('No se pudo guardar la sesión en este navegador:', error);
  }
};

export const limpiarTokenSesion = (): void => {
  tokenSesion = '';
  try {
    localStorage.removeItem(CLAVE_TOKEN_SESION);
  } catch (error) {
    console.error('No se pudo borrar la sesión guardada:', error);
  }
};

export const hayTokenSesion = (): boolean => Boolean(tokenSesion);

export const obtenerTokenSesion = (): string => tokenSesion;

export const guardarUsuarioSesion = (usuario: UsuarioSesionGuardada): void => {
  try {
    localStorage.setItem(CLAVE_USUARIO_SESION, JSON.stringify({
      id: usuario.id,
      nombre: usuario.nombre,
      rol: usuario.rol,
      activo: usuario.activo,
    }));
  } catch (error) {
    console.error('No se pudo guardar el usuario de la sesión:', error);
  }
};

export const obtenerUsuarioSesion = (): UsuarioSesionGuardada | null => {
  try {
    const valor = localStorage.getItem(CLAVE_USUARIO_SESION);
    if (!valor) return null;
    const usuario = JSON.parse(valor) as Partial<UsuarioSesionGuardada>;
    if (
      typeof usuario.id !== 'string' ||
      typeof usuario.nombre !== 'string' ||
      (usuario.rol !== 'worker' && usuario.rol !== 'manager') ||
      usuario.activo !== true
    ) return null;
    return usuario as UsuarioSesionGuardada;
  } catch (error) {
    console.error('No se pudo leer el usuario de la sesión:', error);
    return null;
  }
};

export const limpiarUsuarioSesion = (): void => {
  try {
    localStorage.removeItem(CLAVE_USUARIO_SESION);
  } catch (error) {
    console.error('No se pudo borrar el usuario de la sesión:', error);
  }
};

export const llamarFuncionSupabase = async <T extends RespuestaFuncion>(
  action: string,
  datos: Record<string, unknown> = {},
  usarSesion = true,
  tokenSesionForzado?: string,
): Promise<T> => {
  const { url, publishableKey } = obtenerConfiguracion();
  const token = tokenSesionForzado ?? tokenSesion;
  const authorization = usarSesion && token
    ? `Bearer ${token}`
    : `Bearer ${publishableKey}`;
  const response = await fetch(`${url}/functions/v1/flujo-db`, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      Authorization: authorization,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...datos }),
  });

  let resultado: T;
  try {
    resultado = await response.json() as T;
  } catch {
    throw new Error('RESPUESTA_SUPABASE_INVALIDA');
  }
  if (!response.ok) {
    throw new Error(resultado.error || resultado.message || 'ERROR_SUPABASE');
  }
  return resultado;
};
