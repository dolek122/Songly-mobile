import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { api } from '../../api/client';
import type { Notification, Page } from '../../api/models';
import { relativeTime } from '../../lib/relativeTime';
import { mapPages, usePagedList } from '../../features/common';
import { isModerationDecision, notificationTarget, notificationText } from '../../features/notifications';
import { postKeys } from '../../features/posts';
import { Avatar, Button, Centered, EmptyState, Header, Icon, IconButton, ListFooter, Row, T } from '../../ui/components';
import { colors, fonts, radius, spacing } from '../../ui/theme';

const LIST_KEY = ['notifications', 'list'];
const UNREAD_KEY = ['notifications', 'unread'];

export default function NotificationsScreen() {
  const queryClient = useQueryClient();
  const list = usePagedList(LIST_KEY, (page) => api.notifications(page), (n: Notification) => n.id, {
    errorAction: 'Nie udało się wczytać powiadomień',
  });
  const unread = useQuery({ queryKey: UNREAD_KEY, queryFn: () => api.unreadNotificationCount() });
  const unreadCount = unread.data ?? 0;

  const setRead = (match: (n: Notification) => boolean, readAt: string | null) =>
    queryClient.setQueryData<InfiniteData<Page<Notification>>>(LIST_KEY, (data) =>
      mapPages(data, (n) => (match(n) ? { ...n, readAt } : n)),
    );

  const markRead = async (n: Notification) => {
    if (n.readAt) return;
    setRead((x) => x.id === n.id, new Date().toISOString());
    queryClient.setQueryData<number>(UNREAD_KEY, (c) => Math.max(0, (c ?? 1) - 1));
    try {
      await api.markNotificationRead(n.id);
    } catch {
      setRead((x) => x.id === n.id, null);
      queryClient.setQueryData<number>(UNREAD_KEY, (c) => (c ?? 0) + 1);
    }
  };

  const markAllRead = async () => {
    if (unreadCount === 0) return;
    const before = queryClient.getQueryData(LIST_KEY);
    setRead((x) => !x.readAt, new Date().toISOString());
    queryClient.setQueryData(UNREAD_KEY, 0);
    try {
      await api.markAllNotificationsRead();
    } catch {
      queryClient.setQueryData(LIST_KEY, before);
      void unread.refetch();
      void list.refresh();
    }
  };

  const open = (n: Notification) => {
    void markRead(n);
    const target = notificationTarget(n);
    if (!target) return;
    switch (target.kind) {
      case 'post':
        router.push({ pathname: '/post/[id]', params: { id: target.postId } });
        break;
      case 'community':
        router.push({ pathname: '/community/[id]', params: { id: target.communityId } });
        break;
      case 'friends':
        router.push('/friends');
        break;
      case 'adminReports':
        router.push({ pathname: '/admin', params: { section: 'REPORTS' } });
        break;
    }
  };

  const refresh = () => {
    void list.refresh();
    void unread.refetch();
  };

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={unreadCount > 0 ? `Powiadomienia (${unreadCount})` : 'Powiadomienia'}
        back
        onBack={() => {
          void queryClient.invalidateQueries({ queryKey: postKeys.feed });
          router.back();
        }}
        actions={
          <>
            {unreadCount > 0 ? <IconButton name="done-all" label="Oznacz wszystkie jako przeczytane" onPress={markAllRead} /> : null}
            <IconButton name="mail-outline" label="Powiadomienia e-mail" onPress={() => router.push('/mail-preferences')} />
          </>
        }
      />
      {list.isLoading ? (
        <Centered />
      ) : list.error ? (
        <EmptyState icon="cloud-off" message={list.error} action={<Button label="Spróbuj ponownie" onPress={refresh} />} />
      ) : list.items.length === 0 ? (
        <EmptyState icon="notifications-none" message="Brak powiadomień." />
      ) : (
        <FlatList
          data={list.items}
          keyExtractor={(n) => n.id}
          contentContainerStyle={{ padding: spacing.lg, gap: 10 }}
          refreshControl={<RefreshControl refreshing={list.isRefreshing} onRefresh={refresh} tintColor={colors.accent} colors={[colors.accent]} />}
          onEndReached={list.loadMore}
          onEndReachedThreshold={0.5}
          renderItem={({ item }) => <NotificationCard notification={item} onPress={() => open(item)} />}
          ListFooterComponent={<ListFooter loading={list.isLoadingMore} error={list.appendError} onRetry={list.retryMore} />}
        />
      )}
    </View>
  );
}

function NotificationCard({ notification, onPress }: { notification: Notification; onPress: () => void }) {
  const unread = !notification.readAt;
  const text = notificationText(notification);
  return (
    <Pressable
      onPress={onPress}
      disabled={!unread && notificationTarget(notification) == null}
      accessibilityRole="button"
      accessibilityLabel={`${text}, ${relativeTime(notification.createdAt)}${unread ? ', nieprzeczytane' : ''}`}
      style={({ pressed }) => ({
        backgroundColor: unread ? colors.accentSoft : colors.surfaceCard,
        borderRadius: radius.md,
        padding: spacing.lg,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Row>
        {isModerationDecision(notification) ? (
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="groups" color={colors.onAccentSoft} />
          </View>
        ) : (
          <Pressable
            onPress={() => router.push({ pathname: '/user/[id]', params: { id: notification.actorId } })}
            accessibilityRole="button"
            accessibilityLabel={`Profil: ${notification.actorDisplayName ?? 'nieznany użytkownik'}`}
          >
            <Avatar userId={notification.actorId} name={notification.actorDisplayName ?? '?'} url={notification.actorAvatarUrl} size={40} />
          </Pressable>
        )}
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: unread ? fonts.semibold : fonts.regular }}>{text}</T>
          <T variant="labelSmall" color={colors.textSecondary} style={{ marginTop: 2 }}>
            {relativeTime(notification.createdAt)}
          </T>
        </View>
        {unread ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} /> : null}
      </Row>
    </Pressable>
  );
}
