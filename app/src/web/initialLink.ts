import { Platform } from 'react-native';

import { pendingLinks } from '../session/pendingLinks';

const AUTH_PATHS = ['/register', '/forgot-password'];
const GATE_PATHS = ['/', '/login', '/splash', '/suspended', '/onboarding'];

let initialPath: string | null = null;

/**
 * Ścieżki /verify-email, /reset-password i /now-playing/spotify nie są ekranami — przekazujemy je sesji
 * tak jak linki songly:// w aplikacji i czyścimy adres, żeby jednorazowy token nie został w historii
 * przeglądarki. Każdy inny adres zapamiętujemy: router zgubi go, zanim sprawdzimy sesję.
 */
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const { pathname, search } = window.location;
  if (pendingLinks.offer(`songly:/${pathname}${search}`)) window.history.replaceState(null, '', '/');
  else if (!GATE_PATHS.includes(pathname)) initialPath = pathname + search;
}

/** Adres podstrony, od której zaczęto (odświeżenie, wklejony link) — do otwarcia raz: przed albo po zalogowaniu. */
export function takeInitialPath(area: 'auth' | 'app'): string | null {
  const path = initialPath;
  if (!path || AUTH_PATHS.includes(path.split('?')[0]) !== (area === 'auth')) return null;
  initialPath = null;
  return path;
}
