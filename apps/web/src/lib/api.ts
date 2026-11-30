/**
 * Cliente HTTP da API. Front e API ficam na mesma origem (proxy do Vite em dev, nginx no
 * Docker), então o cookie httpOnly de sessão vai junto sem configuração extra.
 */
const BASE_URL = '/api/v1';

interface ApiErrorBody {
  error?: { code?: string; message?: string; details?: unknown };
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Erros de validação por campo, no formato { 'buyer.document': 'CPF inválido' }. */
  fieldErrors(): Record<string, string> {
    if (!Array.isArray(this.details)) return {};
    const errors: Record<string, string> = {};
    for (const item of this.details as Array<{ path?: unknown; message?: unknown }>) {
      if (typeof item.path === 'string' && typeof item.message === 'string') {
        errors[item.path] ??= item.message;
      }
    }
    return errors;
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      headers: {
        ...(options.body !== undefined && { 'Content-Type': 'application/json' }),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    // status 0 = a requisição nem chegou ao servidor (sem internet, API fora do ar).
    throw new ApiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor. Tente novamente.');
  }

  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? 'Algo deu errado. Tente novamente.',
      error?.details,
    );
  }
  return data as T;
}
