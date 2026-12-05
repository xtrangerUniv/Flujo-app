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

let tokenSesion = '';

export const establecerTokenSesion = (token: string): void => {
  tokenSesion = token;
};

export const limpiarTokenSesion = (): void => {
  tokenSesion = '';
};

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
