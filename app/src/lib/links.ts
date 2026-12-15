const TOKEN_PARAM = /[?&]token=([A-Za-z0-9_-]+)/;
const BARE_TOKEN = /^[A-Za-z0-9_-]+$/;

/** Token z wklejonego linku z maila albo sam token. */
export function extractLinkToken(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = TOKEN_PARAM.exec(trimmed);
  if (match) return match[1];
  return BARE_TOKEN.test(trimmed) ? trimmed : null;
}

export type AuthLink = { kind: 'verify-email' | 'reset-password'; token: string };

const AUTH_KIND = /^songly:\/\/(verify-email|reset-password)(?:[/?#]|$)/i;

/** songly://verify-email?token=… i songly://reset-password?token=… z maili backendu. */
export function parseAuthLink(url: string): AuthLink | null {
  const trimmed = url.trim();
  const kind = AUTH_KIND.exec(trimmed)?.[1]?.toLowerCase();
  if (!kind) return null;
  const token = extractLinkToken(trimmed);
  if (!token) return null;
  return { kind: kind as AuthLink['kind'], token };
}

export type SpotifyConnectResult =
  | { result: 'authorized'; ticket: string }
  | { result: 'denied' }
  | { result: 'failed'; code: string | null };

const SPOTIFY_LINK = /^songly:\/\/now-playing\/spotify\/?(?:\?([^#]*))?(?:#.*)?$/i;

/** Powrót z autoryzacji Spotify: songly://now-playing/spotify?result=authorized&ticket=… */
export function parseSpotifyConnectResult(url: string): SpotifyConnectResult | null {
  const match = SPOTIFY_LINK.exec(url.trim());
  if (!match) return null;
  const params = new Map<string, string>();
  for (const pair of (match[1] ?? '').split('&')) {
    const eq = pair.indexOf('=');
    const name = eq < 0 ? pair : pair.slice(0, eq);
    if (name) params.set(name, eq < 0 ? '' : pair.slice(eq + 1));
  }
  switch (params.get('result')) {
    case 'authorized': {
      const ticket = params.get('ticket');
      return ticket ? { result: 'authorized', ticket } : { result: 'failed', code: null };
    }
    case 'denied':
      return { result: 'denied' };
    case 'error':
      return { result: 'failed', code: params.get('code') || null };
    default:
      return null;
  }
}
