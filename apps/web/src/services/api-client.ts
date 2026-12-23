/**
 * Same-origin HTTP client for /api/v1/* with:
 * - credentials: 'include' (host-only httpOnly cookies)
 * - X-Requested-With CSRF helper header
 * - Single-flight silent 401 refresh lock preventing concurrent refresh token rotation races
 */
import type { ApiErrorResponse } from '@stayfinder/shared';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshInFlight: Promise<boolean> | null = null;

async function attemptSilentRefresh(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'stayfinder' },
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { body, headers, skipAuthRefresh, ...rest } = options;

  const init: RequestInit = {
    ...rest,
    credentials: 'include',
    headers: {
      'X-Requested-With': 'stayfinder',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(headers as Record<string, string> | undefined),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };

  let res = await fetch(path, init);

  if (
    res.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/api/v1/auth/login') &&
    !path.startsWith('/api/v1/auth/register') &&
    !path.startsWith('/api/v1/auth/refresh')
  ) {
    const refreshed = await attemptSilentRefresh();
    if (refreshed) {
      res = await fetch(path, init);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : null;

  if (!res.ok) {
    const errPayload = data as ApiErrorResponse | null;
    throw new ApiClientError(
      res.status,
      errPayload?.error?.code || `HTTP_${res.status}`,
      errPayload?.error?.message || res.statusText || 'Request failed',
      errPayload?.error?.details
    );
  }

  return data as T;
}
