import { useSyncExternalStore } from 'react';

import { parseAuthLink, parseSpotifyConnectResult, type AuthLink, type SpotifyConnectResult } from '../lib/links';

/**
 * Linki z maili (weryfikacja, reset hasła) i powroty z autoryzacji Spotify czekają tu, aż odbierze je
 * właściwy ekran — tak jak pendingAuthLink / pendingSpotifyResult w MainActivity.
 */
type State = { authLink: AuthLink | null; spotify: SpotifyConnectResult | null; openNotifications: boolean };

let state: State = { authLink: null, spotify: null, openNotifications: false };
const listeners = new Set<() => void>();
const handledTickets = new Set<string>();

const emit = () => listeners.forEach((l) => l());

export const pendingLinks = {
  get: () => state,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** Zwraca true, jeśli adres był linkiem aplikacji, który ktoś teraz obsłuży. */
  offer(url: string): boolean {
    const authLink = parseAuthLink(url);
    if (authLink) {
      state = { ...state, authLink };
      emit();
      return true;
    }
    const spotify = parseSpotifyConnectResult(url);
    if (spotify) {
      if (spotify.result === 'authorized') {
        // Ten sam powrót może przyjść i z sesji przeglądarki, i jako link systemowy.
        if (handledTickets.has(spotify.ticket)) return true;
        handledTickets.add(spotify.ticket);
      }
      state = { ...state, spotify };
      emit();
      return true;
    }
    return false;
  },
  openNotifications() {
    state = { ...state, openNotifications: true };
    emit();
  },
  takeAuthLink(): AuthLink | null {
    const link = state.authLink;
    if (link) {
      state = { ...state, authLink: null };
      emit();
    }
    return link;
  },
  takeSpotify(): SpotifyConnectResult | null {
    const result = state.spotify;
    if (result) {
      state = { ...state, spotify: null };
      emit();
    }
    return result;
  },
  takeOpenNotifications(): boolean {
    const open = state.openNotifications;
    if (open) {
      state = { ...state, openNotifications: false };
      emit();
    }
    return open;
  },
  clearAuthLink() {
    if (state.authLink) {
      state = { ...state, authLink: null };
      emit();
    }
  },
};

export const usePendingLinks = () => useSyncExternalStore(pendingLinks.subscribe, pendingLinks.get);
