import { useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { api } from '../api/client';
import type { Page, Post } from '../api/models';
import { mapPages } from './common';

/** Klucze list z postami: feed, posty autora, posty społeczności. */
export const postKeys = {
  feed: ['feed'] as const,
  byAuthor: (userId: string) => ['posts', 'author', userId] as const,
  byCommunity: (communityId: string) => ['posts', 'community', communityId] as const,
  detail: (postId: string) => ['post', postId] as const,
};

/** Aktualizuje post w każdej liście i w szczególe — polubienie w feedzie widać też w profilu autora. */
export function updatePostEverywhere(queryClient: QueryClient, postId: string, fn: (post: Post) => Post | null) {
  const map = (post: Post) => (post.id === postId ? fn(post) : post);
  for (const key of [postKeys.feed, ['posts']]) {
    queryClient.setQueriesData<InfiniteData<Page<Post>>>({ queryKey: key }, (data) => mapPages(data, map));
  }
  queryClient.setQueryData<Post>(postKeys.detail(postId), (post) => (post ? (fn(post) ?? post) : post));
}

export function usePostActions() {
  const queryClient = useQueryClient();

  const toggleLike = useCallback(
    async (post: Post) => {
      const liked = !post.likedByMe;
      updatePostEverywhere(queryClient, post.id, (p) => ({ ...p, likedByMe: liked, likeCount: p.likeCount + (liked ? 1 : -1) }));
      try {
        await (liked ? api.likePost(post.id) : api.unlikePost(post.id));
      } catch {
        updatePostEverywhere(queryClient, post.id, (p) => ({ ...p, likedByMe: post.likedByMe, likeCount: post.likeCount }));
      }
    },
    [queryClient],
  );

  const toggleShare = useCallback(
    async (post: Post) => {
      const shared = !post.sharedByMe;
      updatePostEverywhere(queryClient, post.id, (p) => ({
        ...p,
        sharedByMe: shared,
        shareCount: p.shareCount + (shared ? 1 : -1),
      }));
      try {
        await (shared ? api.sharePost(post.id) : api.unsharePost(post.id));
      } catch {
        updatePostEverywhere(queryClient, post.id, (p) => ({ ...p, sharedByMe: post.sharedByMe, shareCount: post.shareCount }));
      }
    },
    [queryClient],
  );

  /** Usuwa post (autor albo moderacja społeczności); rzuca błąd do pokazania. */
  const deletePost = useCallback(
    async (postId: string) => {
      await api.deletePost(postId);
      updatePostEverywhere(queryClient, postId, () => null);
      queryClient.removeQueries({ queryKey: postKeys.detail(postId) });
    },
    [queryClient],
  );

  const adjustCommentCount = useCallback(
    (postId: string, delta: number) =>
      updatePostEverywhere(queryClient, postId, (p) => ({ ...p, commentCount: Math.max(0, p.commentCount + delta) })),
    [queryClient],
  );

  return { toggleLike, toggleShare, deletePost, adjustCommentCount };
}
