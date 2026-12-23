import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthTokens } from './models';

export interface TokenStorage {
  getTokens(): Promise<AuthTokens | null>;
  saveTokens(tokens: AuthTokens): Promise<void>;
  clear(): Promise<void>;
  /** Wykonuje odświeżenie tokenów na wyłączność — w przeglądarce tokeny są wspólne dla wszystkich kart. */
  exclusive?<T>(action: () => Promise<T>): Promise<T>;
}

const KEY = 'songly.auth.tokens';

/** SecureStore nie działa w przeglądarce, więc tam tokeny lądują w localStorage. */
const IS_WEB = Platform.OS === 'web';

const store =
  IS_WEB
    ? {
        getItemAsync: async (key: string) => globalThis.localStorage?.getItem(key) ?? null,
        setItemAsync: async (key: string, value: string) => globalThis.localStorage?.setItem(key, value),
        deleteItemAsync: async (key: string) => globalThis.localStorage?.removeItem(key),
      }
    : SecureStore;

/** Tokeny w Keychain (iOS) / Keystore (Android) — odpowiednik AndroidKeystoreTokenStorage i KeychainTokenStorage. */
export class SecureTokenStorage implements TokenStorage {
  private cache: AuthTokens | null | undefined;

  async getTokens(): Promise<AuthTokens | null> {
    // W przeglądarce tokeny mogła zmienić inna karta, więc zawsze czytamy aktualne.
    if (!IS_WEB && this.cache !== undefined) return this.cache;
    try {
      const raw = await store.getItemAsync(KEY);
      this.cache = raw ? (JSON.parse(raw) as AuthTokens) : null;
    } catch {
      this.cache = null;
    }
    return this.cache;
  }

  async saveTokens(tokens: AuthTokens): Promise<void> {
    this.cache = tokens;
    await store.setItemAsync(KEY, JSON.stringify(tokens));
  }

  async clear(): Promise<void> {
    this.cache = null;
    await store.deleteItemAsync(KEY);
  }

  exclusive<T>(action: () => Promise<T>): Promise<T> {
    const locks = IS_WEB ? globalThis.navigator?.locks : undefined;
    return locks ? (locks.request(KEY, action) as Promise<T>) : action();
  }
}

/** Przeglądarka: inna karta zalogowała się, wylogowała albo zmieniła konto. Samo odświeżenie tokenów pomijamy. */
export function onSessionChangedInOtherTab(listener: () => void): () => void {
  if (!IS_WEB || typeof window === 'undefined') return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== KEY) return;
    if (event.key === null || tokenOwner(event.oldValue) !== tokenOwner(event.newValue)) listener();
  };
  window.addEventListener('storage', onStorage);
  return () => window.removeEventListener('storage', onStorage);
}

/** Identyfikator użytkownika (`sub`) z tokenu dostępu zapisanego w magazynie. */
export function tokenOwner(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const payload = (JSON.parse(raw) as AuthTokens).accessToken.split('.')[1];
    return (JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

export class InMemoryTokenStorage implements TokenStorage {
  private tokens: AuthTokens | null = null;

  async getTokens() {
    return this.tokens;
  }

  async saveTokens(tokens: AuthTokens) {
    this.tokens = tokens;
  }

  async clear() {
    this.tokens = null;
  }
}
