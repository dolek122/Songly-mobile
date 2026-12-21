import type { FriendNowPlaying } from '../api/models';

export type PresenceProblem = 'CONNECTION' | 'TOO_MANY_STREAMS';

export type FriendsPresence = {
  friends: FriendNowPlaying[];
  live: boolean;
  problem: PresenceProblem | null;
};

export const presenceProblemFor = (status?: number | null): PresenceProblem =>
  status === 429 ? 'TOO_MANY_STREAMS' : 'CONNECTION';

/** Zmiana ze strumienia: znajomy z utworem trafia na listę (posortowaną po nazwie), bez utworu — znika. */
export function applyPresenceChange(friends: FriendNowPlaying[], change: FriendNowPlaying): FriendNowPlaying[] {
  const withoutSubject = friends.filter((f) => f.userId !== change.userId);
  if (!change.status) return withoutSubject.length === friends.length ? friends : withoutSubject;
  return [...withoutSubject, change].sort((a, b) => {
    const an = a.displayName?.toLowerCase();
    const bn = b.displayName?.toLowerCase();
    if (an == null) return bn == null ? 0 : 1;
    if (bn == null) return -1;
    return an < bn ? -1 : an > bn ? 1 : 0;
  });
}

const INITIAL_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const MAX_BACKOFF_SHIFT = 5;

export function reconnectDelayMs(attempt: number): number {
  const capped = Math.min(Math.max(attempt, 0), MAX_BACKOFF_SHIFT);
  return Math.min(INITIAL_RECONNECT_DELAY_MS * 2 ** capped, MAX_RECONNECT_DELAY_MS);
}
