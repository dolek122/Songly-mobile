import { useQuery } from '@tanstack/react-query';

import { api } from '../api/client';
import { hasErrorCode, isApiError } from '../api/errors';
import type { NowPlayingStatus } from '../api/models';

export const MY_NOW_PLAYING = ['now-playing', 'me'];

type CurrentStatus = { status: NowPlayingStatus | null; notice: string | null };
export type StatusRead = CurrentStatus & { shareWithFriends: boolean; spotifyConnected: boolean };

async function readCurrent(): Promise<CurrentStatus> {
  try {
    return { status: await api.nowPlaying(), notice: null };
  } catch (e) {
    if (!hasErrorCode(e, 'PROVIDER_REAUTHORIZATION_REQUIRED')) throw e;
    const notice = isApiError(e) && e.body?.message ? e.body.message : 'Utracono dostęp do Spotify. Połącz konto ponownie.';
    return { status: null, notice };
  }
}

export async function readStatus(): Promise<StatusRead> {
  const [current, settings] = await Promise.all([readCurrent(), api.nowPlayingSettings()]);
  return {
    ...current,
    shareWithFriends: settings.shareWithFriends,
    spotifyConnected: !current.notice && (settings.spotifyConnected || current.status?.provider === 'spotify'),
  };
}

/** Mój status „teraz gram”, wspólny dla zakładek Muzyka i Profil. */
export function useMyNowPlaying() {
  return useQuery({ queryKey: MY_NOW_PLAYING, queryFn: readStatus });
}
