import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Post } from '../api/models';

/** Czy użytkownik przeszedł (albo pominął) wybór gatunków — odpowiednik OnboardingStore. */
export const onboardingStore = {
  async isDone(userId: string) {
    return (await AsyncStorage.getItem(`songly.onboarding.genres_done.${userId}`)) === '1';
  },
  async markDone(userId: string) {
    await AsyncStorage.setItem(`songly.onboarding.genres_done.${userId}`, '1');
  },
};

export type FeedSnapshot = { userId: string | null; posts: Post[]; savedAt: string };

const FEED_KEY = 'songly.feed.snapshot';
export const FEED_SNAPSHOT_MAX_POSTS = 50;

/** Posty z ostatniej wizyty pokazywane bez sieci — odpowiednik FeedCache/FeedSnapshot. */
export const feedCache = {
  async load(): Promise<FeedSnapshot | null> {
    try {
      const raw = await AsyncStorage.getItem(FEED_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as FeedSnapshot;
      return Array.isArray(parsed.posts) ? parsed : null;
    } catch {
      return null;
    }
  },
  async save(userId: string | null, posts: Post[]) {
    const snapshot: FeedSnapshot = {
      userId,
      posts: posts.slice(0, FEED_SNAPSHOT_MAX_POSTS),
      savedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(FEED_KEY, JSON.stringify(snapshot));
  },
  async clear() {
    await AsyncStorage.removeItem(FEED_KEY);
  },
};
