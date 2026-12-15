import * as SecureStore from 'expo-secure-store';

import type { AuthTokens } from './models';

export interface TokenStorage {
  getTokens(): Promise<AuthTokens | null>;
  saveTokens(tokens: AuthTokens): Promise<void>;
  clear(): Promise<void>;
}

const KEY = 'songly.auth.tokens';

/** Tokeny w Keychain (iOS) / Keystore (Android) — odpowiednik AndroidKeystoreTokenStorage i KeychainTokenStorage. */
export class SecureTokenStorage implements TokenStorage {
  private cache: AuthTokens | null | undefined;

  async getTokens(): Promise<AuthTokens | null> {
    if (this.cache !== undefined) return this.cache;
    try {
      const raw = await SecureStore.getItemAsync(KEY);
      this.cache = raw ? (JSON.parse(raw) as AuthTokens) : null;
    } catch {
      this.cache = null;
    }
    return this.cache;
  }

  async saveTokens(tokens: AuthTokens): Promise<void> {
    this.cache = tokens;
    await SecureStore.setItemAsync(KEY, JSON.stringify(tokens));
  }

  async clear(): Promise<void> {
    this.cache = null;
    await SecureStore.deleteItemAsync(KEY);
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
