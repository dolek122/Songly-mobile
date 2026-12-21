import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import type { AuthTokens } from './models';

export interface TokenStorage {
  getTokens(): Promise<AuthTokens | null>;
  saveTokens(tokens: AuthTokens): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'songly.auth.tokens';

/**
 * SecureStore nie działa w przeglądarce. Wersja web służy do testów i podglądu,
 * więc tam tokeny lądują w localStorage.
 */
const store =
  Platform.OS === 'web'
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
    if (this.cache !== undefined) return this.cache;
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
