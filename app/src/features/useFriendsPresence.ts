import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import EventSource from 'react-native-sse';

import { api } from '../api/client';
import { isApiError } from '../api/errors';
import type { FriendNowPlaying } from '../api/models';
import { applyPresenceChange, presenceProblemFor, reconnectDelayMs, type FriendsPresence } from '../lib/presence';

type StreamEvent = 'now-playing';

/**
 * Obecność znajomych na żywo (SonglyApiClient.friendsPresence): najpierw migawka z
 * /now-playing/friends, potem zmiany ze strumienia SSE. Po zerwaniu — ponowne łączenie
 * z rosnącym odstępem; 429 oznacza limit strumieni na innych urządzeniach.
 * Strumień działa tylko, gdy ekran jest widoczny.
 */
export function useFriendsPresence(): FriendsPresence & { connecting: boolean } {
  const [state, setState] = useState<FriendsPresence>({ friends: [], live: false, problem: null });

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      let source: EventSource<StreamEvent> | null = null;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let attempt = 0;
      let friends: FriendNowPlaying[] = [];

      const publish = (next: FriendsPresence) => {
        if (!cancelled) setState(next);
      };

      const retry = (problem: FriendsPresence['problem']) => {
        source?.removeAllEventListeners();
        source?.close();
        source = null;
        if (cancelled) return;
        publish({ friends, live: false, problem });
        timer = setTimeout(connect, reconnectDelayMs(attempt));
        attempt++;
      };

      const connect = async () => {
        timer = null;
        try {
          // Zwykłe żądanie odświeży też wygasły token, zanim otworzymy strumień.
          friends = await api.friendsNowPlaying();
          if (cancelled) return;
          publish({ friends, live: true, problem: null });
          const token = await api.http.accessToken();
          if (cancelled) return;
          const es = new EventSource<StreamEvent>(api.nowPlayingStreamUrl(), {
            headers: token ? { Authorization: `Bearer ${token}` } : {},
            timeout: 0,
            pollingInterval: 0,
          });
          source = es;
          const onChange = (data: string | null) => {
            if (!data) return;
            try {
              friends = applyPresenceChange(friends, JSON.parse(data) as FriendNowPlaying);
              publish({ friends, live: true, problem: null });
            } catch {
              // pojedyncze uszkodzone zdarzenie pomijamy
            }
          };
          es.addEventListener('open', () => {
            attempt = 0;
          });
          es.addEventListener('now-playing', (e) => onChange(e.data));
          es.addEventListener('message', (e) => onChange(e.data));
          es.addEventListener('error', (e) => {
            const status = e.type === 'error' ? e.xhrStatus : undefined;
            if (status === 401) {
              void api.http.storage.getTokens().then((t) => api.http.refreshTokens(t)).catch(() => undefined);
            }
            retry(presenceProblemFor(status));
          });
          es.addEventListener('close', () => retry('CONNECTION'));
        } catch (e) {
          retry(isApiError(e) ? presenceProblemFor(e.status) : 'CONNECTION');
        }
      };

      void connect();
      return () => {
        cancelled = true;
        if (timer) clearTimeout(timer);
        source?.removeAllEventListeners();
        source?.close();
      };
    }, []),
  );

  return {
    ...state,
    connecting: !state.live && state.problem !== 'TOO_MANY_STREAMS' && state.friends.length === 0,
  };
}
