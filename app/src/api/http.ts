import { REQUEST_TIMEOUT_MS } from './config';
import { ApiError, SessionExpiredError } from './errors';
import type { ApiErrorBody, AuthTokens } from './models';
import type { TokenStorage } from './tokenStorage';

export type Query = Record<string, string | number | boolean | null | undefined>;

export type RequestOptions = {
  query?: Query;
  /** Ciało JSON albo FormData (upload zdjęć). */
  body?: unknown;
  /** false dla endpointów publicznych (logowanie, rejestracja, reset hasła). */
  auth?: boolean;
};

type Fetch = typeof fetch;

const REFRESH_REJECTED = [400, 401];

/**
 * Warstwa HTTP: dokleja token Bearer, a po 401 raz odświeża parę tokenów (jedno wspólne odświeżenie
 * dla równoległych żądań) i powtarza żądanie — tak jak plugin Auth w kliencie Ktor.
 */
export class HttpClient {
  private refreshing: Promise<AuthTokens | null> | null = null;
  private sessionExpiredListeners = new Set<() => void>();

  constructor(
    readonly baseUrl: string,
    readonly storage: TokenStorage,
    private readonly fetchImpl: Fetch = (...args) => fetch(...args),
  ) {}

  onSessionExpired(listener: () => void): () => void {
    this.sessionExpiredListeners.add(listener);
    return () => this.sessionExpiredListeners.delete(listener);
  }

  url(path: string, query?: Query): string {
    const params = Object.entries(query ?? {})
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    return `${this.baseUrl}${path}${params ? `?${params}` : ''}`;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.send(method, path, options);
    return (await parseBody(response)) as T;
  }

  /** Surowa odpowiedź (2xx) — dla endpointów zwracających 204. */
  async send(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const auth = options.auth ?? true;
    const tokens = auth ? await this.storage.getTokens() : null;
    let response = await this.raw(method, path, options, tokens?.accessToken);

    if (auth && response.status === 401) {
      await throwIfWrongPassword(response);
      const refreshed = await this.refreshTokens(tokens);
      if (!refreshed) throw new SessionExpiredError();
      response = await this.raw(method, path, options, refreshed.accessToken);
      if (response.status === 401) {
        await throwIfWrongPassword(response);
        await this.expireSession();
        throw new SessionExpiredError();
      }
    }

    if (!response.ok) throw await toApiError(response);
    return response;
  }

  /** Aktualny token dostępu (dla strumienia SSE). */
  async accessToken(): Promise<string | null> {
    return (await this.storage.getTokens())?.accessToken ?? null;
  }

  /**
   * Odświeża tokeny po odrzuceniu `stale`. Gdy w międzyczasie inne żądanie już je odświeżyło,
   * zwraca nowe bez kolejnego wywołania /refresh (refresh token jest jednorazowy — ponowne użycie
   * unieważnia wszystkie sesje).
   */
  async refreshTokens(stale: AuthTokens | null): Promise<AuthTokens | null> {
    const current = await this.storage.getTokens();
    if (current && stale && current.accessToken !== stale.accessToken) return current;
    if (!this.refreshing) {
      const refresh = async () => {
        // Zanim dostaliśmy wyłączność, tokeny mogła odświeżyć inna karta przeglądarki.
        const latest = await this.storage.getTokens();
        if (latest && current && latest.accessToken !== current.accessToken) return latest;
        return this.doRefresh(latest);
      };
      this.refreshing = (this.storage.exclusive?.(refresh) ?? refresh()).finally(() => {
        this.refreshing = null;
      });
    }
    return this.refreshing;
  }

  private async doRefresh(current: AuthTokens | null): Promise<AuthTokens | null> {
    if (!current?.refreshToken) {
      await this.expireSession();
      return null;
    }
    // Błąd sieci i awaria serwera lecą dalej bez wylogowania — sesję kończy tylko odrzucony refresh token.
    const response = await this.raw('POST', '/api/v1/auth/refresh', { body: { refreshToken: current.refreshToken } });
    if (REFRESH_REJECTED.includes(response.status)) {
      await this.expireSession();
      return null;
    }
    if (!response.ok) throw await toApiError(response);
    const refreshed = (await response.json()) as AuthTokens;
    await this.storage.saveTokens(refreshed);
    return refreshed;
  }

  private async expireSession() {
    await this.storage.clear();
    this.sessionExpiredListeners.forEach((l) => l());
  }

  private async raw(method: string, path: string, options: RequestOptions, accessToken?: string): Promise<Response> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    let body: BodyInit | undefined;
    if (options.body instanceof FormData) {
      body = options.body;
    } else if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(options.body);
    }
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await this.fetchImpl(this.url(path, options.query), {
        method,
        headers,
        body,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
  }
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  return text ? JSON.parse(text) : undefined;
}

async function throwIfWrongPassword(response: Response): Promise<void> {
  const error = await toApiError(response);
  if (error.code === 'INVALID_CREDENTIALS') throw error;
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: ApiErrorBody | null = null;
  try {
    const parsed = JSON.parse(await response.text());
    if (parsed && typeof parsed.code === 'string') body = parsed as ApiErrorBody;
  } catch {
    body = null;
  }
  return new ApiError(response.status, body);
}
