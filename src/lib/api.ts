import { env } from '@/lib/env';
import { supabase } from '@/lib/supabase/client';

/** Fehler einer /api-Antwort. `status` 0 bedeutet: keine Verbindung. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ApiRequestInit {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  /** JSON-Body. Wird mit Content-Type application/json gesendet. */
  json?: unknown;
  /** Multipart-Body (z. B. Foto-Upload). Content-Type setzt fetch inkl. Boundary selbst. */
  form?: FormData;
  signal?: AbortSignal;
}

export interface ApiClientDeps {
  baseUrl: string;
  /** Aktuelles Access-Token oder null, wenn niemand angemeldet ist. */
  getAccessToken: () => Promise<string | null>;
  /** Erneuert die Session und liefert das neue Token (oder null). */
  refreshAccessToken: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
}

export interface ApiClient {
  request<T>(path: string, init?: ApiRequestInit): Promise<T>;
}

/**
 * Client für die /api-Routen des Web-Backends. Schickt das Supabase-Access-Token als
 * Bearer-Token (siehe docs/guides/mobile-app-api-auth.md im Web-Repo) und wiederholt eine Anfrage
 * genau einmal mit erneuertem Token, wenn der Server mit 401 antwortet.
 */
export function createApiClient(deps: ApiClientDeps): ApiClient {
  const doFetch = deps.fetchImpl ?? fetch;

  async function send(path: string, init: ApiRequestInit, token: string | null): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    let body: BodyInit | undefined;
    if (init.form) {
      body = init.form;
    } else if (init.json !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(init.json);
    }

    try {
      return await doFetch(`${deps.baseUrl}${path}`, {
        method: init.method ?? 'GET',
        headers,
        body,
        signal: init.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') throw error;
      throw new ApiError(0, null, 'Network request failed');
    }
  }

  return {
    async request<T>(path: string, init: ApiRequestInit = {}): Promise<T> {
      let response = await send(path, init, await deps.getAccessToken());

      if (response.status === 401) {
        const refreshed = await deps.refreshAccessToken();
        if (refreshed) response = await send(path, init, refreshed);
      }

      if (!response.ok) {
        const payload = await readJson(response);
        const code = typeof payload?.error === 'string' ? payload.error : null;
        throw new ApiError(response.status, code, code ?? `HTTP ${response.status}`);
      }

      if (response.status === 204) return undefined as T;
      return (await readJson(response)) as T;
    },
  };
}

async function readJson(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed: unknown = await response.json();
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Client mit der Session aus dem Supabase-Client der App. */
export const api: ApiClient = createApiClient({
  baseUrl: env.apiUrl,
  getAccessToken: async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
  refreshAccessToken: async () => (await supabase.auth.refreshSession()).data.session?.access_token ?? null,
});
