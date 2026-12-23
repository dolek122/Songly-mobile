import { fetch as streamingFetch } from 'expo/fetch';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { api } from '../api/client';
import { isApiError } from '../api/errors';
import type { FriendNowPlaying } from '../api/models';
import { onForegroundChange } from '../lib/appState';
import { applyPresenceChange, presenceProblemFor, reconnectDelayMs, type FriendsPresence, type PresenceProblem } from '../lib/presence';
import { createSseParser } from '../lib/sse';

const STREAM_IDLE_TIMEOUT_MS = 60_000;

class StreamStatusError extends Error {
  /** retryNow: token właśnie odświeżony — łączymy od razu, bez czekania. */
  constructor(
    readonly status: number,
    readonly retryNow = false,
  ) {
    super(`HTTP ${status}`);
  }
}

function followPresence(initial: FriendNowPlaying[], onChange: (presence: FriendsPresence) => void): () => void {
  let cancelled = false;
  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;
  let friends = initial;

  const publish = (next: FriendsPresence) => {
    if (!cancelled) onChange(next);
  };

  const streamOnce = async (mayRefresh: boolean) => {
    const current = new AbortController();
    controller = current;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    const noteActivity = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => current.abort(), STREAM_IDLE_TIMEOUT_MS);
    };
    noteActivity();
    try {
      await readStream(current, mayRefresh, noteActivity);
    } finally {
      clearTimeout(idleTimer);
    }
  };

  const readStream = async (current: AbortController, mayRefresh: boolean, noteActivity: () => void) => {
    const tokens = await api.http.storage.getTokens();
    const response = await streamingFetch(api.nowPlayingStreamUrl(), {
      headers: {
        Accept: 'text/event-stream',
        ...(tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
      },
      signal: current.signal,
    });
    if (!response.ok || !response.body) {
      if (response.status === 401 && mayRefresh && (await api.http.refreshTokens(tokens).catch(() => null))) {
        throw new StreamStatusError(401, true);
      }
      throw new StreamStatusError(response.status);
    }
    attempt = 0;

    // Strumień jest otwarty, zanim pobierzemy migawkę: zmiany, które przyjdą w międzyczasie,
    // czekają w kolejce i trafiają na migawkę — nic nie ginie między jednym a drugim.
    let snapshotLoaded = false;
    const queued: FriendNowPlaying[] = [];
    const parser = createSseParser((event) => {
      if (event.event !== 'now-playing' && event.event !== 'message') return;
      let change: FriendNowPlaying;
      try {
        change = JSON.parse(event.data) as FriendNowPlaying;
      } catch {
        return; // pojedyncze uszkodzone zdarzenie pomijamy
      }
      if (!snapshotLoaded) {
        queued.push(change);
        return;
      }
      friends = applyPresenceChange(friends, change);
      publish({ friends, live: true, problem: null });
    });
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    const pump = (async () => {
      for (;;) {
        const { done, value } = await reader.read();
        if (done || cancelled) return;
        noteActivity();
        parser.push(value);
      }
    })();

    let snapshot: FriendNowPlaying[];
    try {
      snapshot = await api.friendsNowPlaying();
    } catch (e) {
      current.abort();
      await pump.catch(() => undefined);
      throw e;
    }
    friends = queued.splice(0).reduce(applyPresenceChange, snapshot);
    snapshotLoaded = true;
    publish({ friends, live: true, problem: null });
    await pump;
  };

  const connect = async (mayRefresh = true) => {
    timer = null;
    let problem: PresenceProblem = 'CONNECTION';
    try {
      await streamOnce(mayRefresh);
    } catch (e) {
      if (e instanceof StreamStatusError && e.retryNow && !cancelled) return void connect(false);
      if (e instanceof StreamStatusError) problem = presenceProblemFor(e.status);
      else if (isApiError(e)) problem = presenceProblemFor(e.status);
    }
    if (cancelled) return;
    publish({ friends, live: false, problem });
    timer = setTimeout(() => void connect(), reconnectDelayMs(attempt));
    attempt++;
  };

  void connect();
  return () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    controller?.abort();
  };
}

/**
 * Obecność znajomych na żywo (SonglyApiClient.friendsPresence): strumień SSE zmian i migawka
 * z /now-playing/friends. Strumień otwieramy przed migawką, żeby nie zgubić zmian między nimi. Każde zakończenie strumienia —
 * błąd sieci, odrzucenie albo zwykłe zamknięcie przez serwer (limit czasu) — kończy się
 * ponownym połączeniem z rosnącym odstępem; 429 oznacza limit strumieni na innych urządzeniach.
 * Strumień działa tylko, gdy ekran jest widoczny, a aplikacja na pierwszym planie.
 */
export function useFriendsPresence(): FriendsPresence & { connecting: boolean } {
  const [state, setState] = useState<FriendsPresence>({ friends: [], live: false, problem: null });

  useFocusEffect(
    useCallback(() => {
      let friends: FriendNowPlaying[] = [];
      const start = () =>
        followPresence(friends, (next) => {
          friends = next.friends;
          setState(next);
        });
      let stop = start();
      const unsubscribe = onForegroundChange((foreground) => {
        stop();
        if (foreground) stop = start();
        else setState((current) => ({ ...current, live: false }));
      });
      return () => {
        unsubscribe();
        stop();
      };
    }, []),
  );

  return {
    ...state,
    connecting: !state.live && state.problem !== 'TOO_MANY_STREAMS' && state.friends.length === 0,
  };
}
