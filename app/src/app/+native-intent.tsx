import { pendingLinks } from '../session/pendingLinks';

/**
 * Linki songly:// z maili i z autoryzacji Spotify nie są ekranami — przekazujemy je sesji, a router
 * zostaje na bieżącym ekranie (albo startuje od początku, gdy link otworzył aplikację).
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    const url = path.startsWith('songly://') ? path : `songly://${path.replace(/^\/+/, '')}`;
    if (pendingLinks.offer(url)) return initial ? '/' : null;
    return path;
  } catch {
    return '/';
  }
}
