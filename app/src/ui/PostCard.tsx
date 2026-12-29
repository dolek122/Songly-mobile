import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Post } from '../api/models';
import { relativeTime } from '../lib/relativeTime';
import { Avatar, Card, Icon, IconButton, Row, T, type IconName } from './components';
import { ActionSheet, type MenuItem } from './overlays';
import { colors, radius, spacing, tintFor } from './theme';

type Props = {
  post: Post;
  canDelete: boolean;
  onToggleLike: (post: Post) => void;
  onOpenComments: (post: Post) => void;
  onToggleShare: (post: Post) => void;
  onDelete: (post: Post) => void;
  onOpenAuthor: (post: Post) => void;
  onReport?: ((post: Post) => void) | null;
  onOpen?: ((post: Post) => void) | null;
};

export const PostCard = memo(function PostCard({
  post,
  canDelete,
  onToggleLike,
  onOpenComments,
  onToggleShare,
  onDelete,
  onOpenAuthor,
  onReport,
  onOpen,
}: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menu: MenuItem[] = [];
  if (onReport) menu.push({ label: 'Zgłoś', icon: 'flag', onPress: () => onReport(post) });
  if (canDelete) menu.push({ label: 'Usuń', icon: 'delete-outline', danger: true, onPress: () => onDelete(post) });

  return (
    <Card style={{ backgroundColor: tintFor(post.authorId), borderRadius: radius.lg, paddingBottom: spacing.xs }}>
      <Row gap={spacing.sm}>
        <Pressable
          onPress={() => onOpenAuthor(post)}
          accessibilityRole="button"
          accessibilityLabel={`${post.authorDisplayName}, ${relativeTime(post.createdAt)}`}
          accessibilityHint="Otwórz profil"
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
        >
          <Avatar userId={post.authorId} name={post.authorDisplayName} url={post.authorAvatarUrl} size={40} background={colors.background} />
          <View style={{ flex: 1 }}>
            <T variant="titleSmall" numberOfLines={1}>
              {post.authorDisplayName}
            </T>
            <T variant="labelSmall" color={colors.textSecondary}>
              {relativeTime(post.createdAt)}
            </T>
          </View>
        </Pressable>
        {menu.length > 0 ? (
          <IconButton name="more-vert" label="Więcej akcji posta" color={colors.textSecondary} onPress={() => setMenuOpen(true)} />
        ) : null}
      </Row>
      <Pressable disabled={!onOpen} onPress={() => onOpen?.(post)} accessibilityRole={onOpen ? 'button' : undefined}>
        <T variant="bodyLarge" style={{ marginTop: 10 }} selectable>
          {post.content}
        </T>
        {post.imageUrl ? (
          <Image
            source={{ uri: post.imageUrl }}
            style={{ marginTop: 10, width: '100%', aspectRatio: 4 / 3, maxHeight: 320, borderRadius: radius.sm }}
            contentFit="cover"
            transition={150}
            accessibilityLabel="Zdjęcie w poście"
          />
        ) : null}
      </Pressable>
      <Row gap={spacing.sm} style={{ marginTop: spacing.xs }}>
        <PostAction
          icon={post.likedByMe ? 'favorite' : 'favorite-border'}
          count={post.likeCount}
          active={post.likedByMe}
          label={`Polubienia: ${post.likeCount}`}
          state={post.likedByMe ? 'polubiony' : 'niepolubiony'}
          onPress={() => onToggleLike(post)}
        />
        <PostAction
          icon="chat-bubble-outline"
          count={post.commentCount}
          active={false}
          label={`Komentarze: ${post.commentCount}`}
          onPress={() => onOpenComments(post)}
        />
        <PostAction
          icon="repeat"
          count={post.shareCount}
          active={post.sharedByMe}
          label={`Udostępnienia: ${post.shareCount}`}
          state={post.sharedByMe ? 'udostępniony' : 'nieudostępniony'}
          onPress={() => onToggleShare(post)}
        />
      </Row>
      <ActionSheet visible={menuOpen} onDismiss={() => setMenuOpen(false)} items={menu} />
    </Card>
  );
});

function PostAction({
  icon,
  count,
  active,
  label,
  state,
  onPress,
}: {
  icon: IconName;
  count: number;
  active: boolean;
  label: string;
  state?: string;
  onPress: () => void;
}) {
  const color = active ? colors.active : colors.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={state ? `${label}, ${state}` : label}
      testID={label}
      hitSlop={6}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.xs, minHeight: 44, opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={icon} size={20} color={color} />
      <T variant="labelLarge" color={color}>
        {String(count)}
      </T>
    </Pressable>
  );
}
