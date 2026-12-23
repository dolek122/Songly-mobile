import { ApiError, SessionExpiredError } from '../errors';
import { HttpClient } from '../http';
import type { AuthTokens } from '../models';
import { InMemoryTokenStorage } from '../tokenStorage';

const tokens = (n: number): AuthTokens => ({
  accessToken: `access-${n}`,
  refreshToken: `refresh-${n}`,
  tokenType: 'Bearer',
  expiresInSeconds: 900,
});

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const wrongPassword = { code: 'INVALID_CREDENTIALS', message: 'Nieprawidłowy e-mail lub hasło', timestamp: 't', path: '/x' };

type Call = { url: string; method: string; auth?: string; body?: string };

function setup(handler: (call: Call) => Response | Promise<Response>) {
  const storage = new InMemoryTokenStorage();
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    const headers = init.headers as Record<string, string>;
    const call = { url, method: init.method!, auth: headers.Authorization, body: init.body as string | undefined };
    calls.push(call);
    return handler(call);
  }) as unknown as typeof fetch;
  return { http: new HttpClient('http://api', storage, fetchImpl), storage, calls };
}

describe('HttpClient', () => {
  it('dokleja token i parametry zapytania', async () => {
    const { http, storage, calls } = setup(() => json(200, { ok: true }));
    await storage.saveTokens(tokens(1));
    await http.request('GET', '/api/v1/feed', { query: { page: 0, size: 20, skip: undefined } });
    expect(calls[0]).toMatchObject({ url: 'http://api/api/v1/feed?page=0&size=20', auth: 'Bearer access-1' });
  });

  it('po 401 odświeża tokeny raz i powtarza żądanie', async () => {
    const { http, storage, calls } = setup((call) => {
      if (call.url.endsWith('/auth/refresh')) return json(200, tokens(2));
      return call.auth === 'Bearer access-2' ? json(200, { id: 'x' }) : json(401);
    });
    await storage.saveTokens(tokens(1));
    await expect(http.request('GET', '/api/v1/profiles/me')).resolves.toEqual({ id: 'x' });
    expect(calls.map((c) => c.url)).toEqual([
      'http://api/api/v1/profiles/me',
      'http://api/api/v1/auth/refresh',
      'http://api/api/v1/profiles/me',
    ]);
    expect(JSON.parse(calls[1].body!)).toEqual({ refreshToken: 'refresh-1' });
    expect(await storage.getTokens()).toEqual(tokens(2));
  });

  it('nie zużywa refresh tokenu drugi raz, gdy inna karta odświeżyła go przed nami', async () => {
    const { http, storage, calls } = setup((call) => (call.auth === 'Bearer access-2' ? json(200, { id: 'x' }) : json(401)));
    await storage.saveTokens(tokens(1));
    Object.assign(storage, {
      exclusive: async <T>(action: () => Promise<T>) => {
        await storage.saveTokens(tokens(2)); // inna karta skończyła, zanim dostaliśmy blokadę
        return action();
      },
    });
    await expect(http.request('GET', '/api/v1/profiles/me')).resolves.toEqual({ id: 'x' });
    expect(calls.filter((c) => c.url.endsWith('/auth/refresh'))).toHaveLength(0);
  });

  it.each([403, 404, 429, 500, 502, 503])('odświeżenie zakończone HTTP %d nie kończy sesji', async (status) => {
    const { http, storage } = setup((call) => json(call.url.endsWith('/auth/refresh') ? status : 401));
    await storage.saveTokens(tokens(1));
    const expired = jest.fn();
    http.onSessionExpired(expired);
    await expect(http.request('GET', '/api/v1/feed')).rejects.toMatchObject({ name: 'ApiError', status });
    expect(expired).not.toHaveBeenCalled();
    expect(await storage.getTokens()).toEqual(tokens(1));
  });

  it.each([400, 401])('refresh token odrzucony kodem HTTP %d kończy sesję', async (status) => {
    const { http, storage } = setup((call) => json(call.url.endsWith('/auth/refresh') ? status : 401));
    await storage.saveTokens(tokens(1));
    const expired = jest.fn();
    http.onSessionExpired(expired);
    await expect(http.request('GET', '/api/v1/feed')).rejects.toBeInstanceOf(SessionExpiredError);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(await storage.getTokens()).toBeNull();
  });

  it('równoległe żądania dzielą jedno odświeżenie (refresh token jest jednorazowy)', async () => {
    let refreshes = 0;
    const { http, storage } = setup(async (call) => {
      if (call.url.endsWith('/auth/refresh')) {
        refreshes++;
        await new Promise((r) => setTimeout(r, 5));
        return json(200, tokens(2));
      }
      return call.auth === 'Bearer access-2' ? json(200, {}) : json(401);
    });
    await storage.saveTokens(tokens(1));
    await Promise.all([http.request('GET', '/a'), http.request('GET', '/b'), http.request('GET', '/c')]);
    expect(refreshes).toBe(1);
  });

  it('nieudane odświeżenie kończy sesję', async () => {
    const { http, storage } = setup(() => json(401));
    const expired = jest.fn();
    http.onSessionExpired(expired);
    await storage.saveTokens(tokens(1));
    await expect(http.request('GET', '/api/v1/feed')).rejects.toBeInstanceOf(SessionExpiredError);
    expect(await storage.getTokens()).toBeNull();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('błędne hasło przy zmianie hasła to nie koniec sesji i nie zużywa refresh tokenu', async () => {
    const { http, storage, calls } = setup(() => json(401, wrongPassword));
    await storage.saveTokens(tokens(1));
    const expired = jest.fn();
    http.onSessionExpired(expired);
    await expect(http.send('PUT', '/api/v1/auth/password', { body: {} })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(calls).toHaveLength(1);
    expect(expired).not.toHaveBeenCalled();
    expect(await storage.getTokens()).toEqual(tokens(1));
  });

  it('błędne hasło po odświeżeniu wygasłego tokenu też nie kończy sesji', async () => {
    const { http, storage } = setup((call) => {
      if (call.url.endsWith('/auth/refresh')) return json(200, tokens(2));
      return call.auth === 'Bearer access-2' ? json(401, wrongPassword) : json(401);
    });
    await storage.saveTokens(tokens(1));
    const expired = jest.fn();
    http.onSessionExpired(expired);
    await expect(http.send('DELETE', '/api/v1/auth/me', { body: {} })).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    expect(expired).not.toHaveBeenCalled();
    expect(await storage.getTokens()).toEqual(tokens(2));
  });

  it('błąd backendu niesie kod i komunikat', async () => {
    const body = { code: 'ACCOUNT_SUSPENDED', message: 'Konto zawieszone', timestamp: 't', path: '/x' };
    const { http, storage } = setup(() => json(403, body));
    await storage.saveTokens(tokens(1));
    const error = (await http.request('GET', '/x').catch((e: unknown) => e)) as ApiError;
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(403);
    expect(error.code).toBe('ACCOUNT_SUSPENDED');
  });

  it('endpointy publiczne nie wysyłają tokenu i nie odświeżają', async () => {
    const body = { code: 'INVALID_CREDENTIALS', message: 'Zły e-mail lub hasło', timestamp: 't', path: '/x' };
    const { http, storage, calls } = setup(() => json(401, body));
    await storage.saveTokens(tokens(1));
    await expect(http.request('POST', '/api/v1/auth/login', { body: {}, auth: false })).rejects.toBeInstanceOf(ApiError);
    expect(calls).toHaveLength(1);
    expect(calls[0].auth).toBeUndefined();
  });

  it('204 daje undefined', async () => {
    const { http } = setup(() => new Response(null, { status: 204 }));
    await expect(http.request('GET', '/api/v1/now-playing/me', { auth: false })).resolves.toBeUndefined();
  });
});
