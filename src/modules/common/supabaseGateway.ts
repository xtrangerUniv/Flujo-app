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

export const llamarFuncionSupabase = async <T extends RespuestaFuncion>(
  action: string,
  datos: Record<string, unknown> = {},
  usarSesion = true,
): Promise<T> => {
  const { url, publishableKey } = obtenerConfiguracion();
  const authorization = usarSesion && tokenSesion
    ? `Bearer ${tokenSesion}`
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
