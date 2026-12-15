import { router } from 'expo-router';
import { useCallback } from 'react';

import { errorMessage } from '../api/errors';
import type { Post } from '../api/models';
import { PostCard } from '../ui/PostCard';
import { confirm, useToast } from '../ui/overlays';
import { usePostActions } from './posts';
import type { ReportTarget } from './ReportDialog';

/** PostCard podpięty pod nawigację, polubienia, usuwanie i zgłoszenia. */
export function PostItem({
  post,
  currentUserId,
  canModerate = false,
  onReport,
  onDeleted,
  openOnPress = false,
}: {
  post: Post;
  currentUserId?: string;
  canModerate?: boolean;
  onReport?: (target: ReportTarget) => void;
  onDeleted?: (post: Post) => void;
  openOnPress?: boolean;
}) {
  const actions = usePostActions();
  const toast = useToast();
  const own = post.authorId === currentUserId;

  const remove = useCallback(
    (p: Post) =>
      confirm({
        title: 'Usunąć post?',
        message: 'Tej operacji nie można cofnąć.',
        confirmLabel: 'Usuń',
        onConfirm: () =>
          actions
            .deletePost(p.id)
            .then(() => onDeleted?.(p))
            .catch((e) => toast(errorMessage(e, 'Nie udało się usunąć posta'))),
      }),
    [actions, onDeleted, toast],
  );

  return (
    <PostCard
      post={post}
      canDelete={own || canModerate}
      onToggleLike={actions.toggleLike}
      onToggleShare={actions.toggleShare}
      onOpenComments={(p) => router.push({ pathname: '/comments/[postId]', params: { postId: p.id } })}
      onOpenAuthor={(p) => router.push({ pathname: '/user/[id]', params: { id: p.authorId } })}
      onOpen={openOnPress ? (p) => router.push({ pathname: '/post/[id]', params: { id: p.id } }) : null}
      onDelete={remove}
      onReport={
        onReport && currentUserId && !own
          ? (p) => onReport({ postId: p.id, inCommunity: p.communityId != null })
          : null
      }
    />
  );
}
