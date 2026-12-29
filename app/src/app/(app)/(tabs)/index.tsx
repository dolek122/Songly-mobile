import { useQuery } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { api } from '../../../api/client';
import type { FriendNowPlaying, Post } from '../../../api/models';
import { relativeTime } from '../../../lib/relativeTime';
import { usePagedList, useMyUserId } from '../../../features/common';
import { postKeys } from '../../../features/posts';
import { PostItem } from '../../../features/PostItem';
import { ReportDialog, reportThanks, type ReportTarget } from '../../../features/ReportDialog';
import { feedCache, type FeedSnapshot } from '../../../session/storage';
import {
  Avatar,
  Banner,
  Button,
  Centered,
  EmptyState,
  Fab,
  Header,
  IconButton,
  ListFooter,
  Row,
  SonglyMark,
  T,
} from '../../../ui/components';
import { Cover } from '../../../ui/Cover';
import { useToast } from '../../../ui/overlays';
import { colors, radius, spacing } from '../../../ui/theme';
import { useWideLayout } from '../../../ui/useWideLayout';

export default function FeedScreen() {
  const toast = useToast();
  const wide = useWideLayout();
  const me = useMyUserId();
  const list = usePagedList(postKeys.feed, (page) => api.feed(page), (p: Post) => p.id, {
    errorAction: 'Nie udało się wczytać feedu',
  });
  const unread = useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => api.unreadNotificationCount() });
  const nowPlaying = useQuery({
    queryKey: ['now-playing', 'friends'],
    queryFn: async () => (await api.friendsNowPlaying()).filter((f) => f.status != null),
  });
  const [reporting, setReporting] = useState<ReportTarget | null>(null);
  const [snapshot, setSnapshot] = useState<FeedSnapshot | null>(null);
  const listRef = useRef<FlatList<Post>>(null);

  // Posty z ostatniej wizyty, zanim (albo jeśli nie) odpowie serwer.
  useEffect(() => {
    void feedCache.load().then(setSnapshot);
  }, []);

  const firstPage = list.query.data?.pages[0];
  useEffect(() => {
    if (firstPage && list.items.length > 0) void feedCache.save(me ?? null, list.items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firstPage, me]);

  // Powrót na ekran po cichu odświeża feed i licznik (onScreenShown).
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void list.query.refetch();
      void unread.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const pullToRefresh = () => {
    void list.refresh();
    void unread.refetch();
    void nowPlaying.refetch();
  };

  const offline = !list.query.data && list.query.isError && snapshot != null && snapshot.posts.length > 0;
  const posts = list.query.data ? list.items : offline || list.isLoading ? (snapshot?.posts ?? []) : [];
  const unreadCount = unread.data ?? 0;

  // W szerokim układzie logo, powiadomienia i nowy post są w menu z boku.
  const header = wide ? (
    <Header title="Główna" large />
  ) : (
    <Header
      large
      title={
        <Row gap={10} style={{ paddingLeft: spacing.xs }}>
          <SonglyMark size={28} color={colors.onAccent} barColor={colors.accent} />
          <T variant="headlineSmall" color={colors.onAccent} accessibilityRole="header">
            Songly
          </T>
        </Row>
      }
      actions={
        <IconButton
          name="notifications-none"
          color={colors.onAccent}
          label={unreadCount > 0 ? `Powiadomienia, nieprzeczytane: ${unreadCount}` : 'Powiadomienia'}
          badge={unreadCount}
          onPress={() => router.push('/notifications')}
        />
      }
    />
  );

  let body;
  if (posts.length === 0 && list.isLoading) {
    body = <Centered />;
  } else if (posts.length === 0 && list.error) {
    body = <EmptyState icon="cloud-off" message={list.error} action={<Button label="Spróbuj ponownie" onPress={() => list.refresh()} />} />;
  } else if (posts.length === 0) {
    body = (
      <EmptyState
        icon="library-music"
        message="Tu pojawią się Twoje posty i posty znajomych. Zacznij od pierwszego!"
        action={<Button label="Napisz post" onPress={() => router.push('/new-post')} />}
      />
    );
  } else {
    body = (
      <FlatList
        ref={listRef}
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 96, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={list.isRefreshing} onRefresh={pullToRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            {offline && snapshot ? (
              <Banner
                icon="cloud-off"
                text={`Brak połączenia. Posty z ostatniej wizyty (${relativeTime(snapshot.savedAt)}).`}
                action={<Button kind="text" label="Odśwież" onPress={pullToRefresh} />}
              />
            ) : null}
            {nowPlaying.data && nowPlaying.data.length > 0 ? <FriendsListeningStrip friends={nowPlaying.data} /> : null}
          </View>
        }
        renderItem={({ item }) => <PostItem post={item} currentUserId={me ?? snapshot?.userId ?? undefined} onReport={setReporting} />}
        ListFooterComponent={<ListFooter loading={list.isLoadingMore} error={list.appendError} onRetry={list.retryMore} />}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {header}
      {body}
      {wide ? null : <Fab icon="add" label="Nowy post" onPress={() => router.push('/new-post')} />}
      <ReportDialog
        target={reporting}
        onDismiss={() => setReporting(null)}
        onReported={(t) => {
          setReporting(null);
          toast(reportThanks(t.inCommunity));
        }}
      />
    </View>
  );
}

function FriendsListeningStrip({ friends }: { friends: FriendNowPlaying[] }) {
  return (
    <View>
      <Row>
        <T variant="titleLarge" accessibilityRole="header" style={{ flex: 1 }}>
          Teraz słuchają
        </T>
        <Button kind="text" label="Wszyscy" onPress={() => router.push('/friends-presence')} />
      </Row>
      <FlatList
        horizontal
        data={friends}
        keyExtractor={(f) => f.userId}
        showsHorizontalScrollIndicator={false}
        // Kafelki przewijają się do samej krawędzi ekranu, mimo marginesu listy postów.
        style={{ marginHorizontal: -spacing.lg }}
        contentContainerStyle={{ gap: spacing.md, paddingHorizontal: spacing.lg }}
        renderItem={({ item }) => <ListeningFriend friend={item} />}
      />
    </View>
  );
}

const TILE = 148;

function ListeningFriend({ friend }: { friend: FriendNowPlaying }) {
  const name = friend.displayName ?? 'Znajomy';
  const track = friend.status?.title ?? '';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: friend.userId } })}
      accessibilityRole="button"
      accessibilityLabel={`${name} słucha: ${track}`}
      accessibilityHint="Otwórz profil"
      style={({ pressed }) => ({ width: TILE, paddingBottom: spacing.xs, opacity: pressed ? 0.85 : 1 })}
    >
      <Cover imageUrl={friend.status?.imageUrl} title={track} style={{ width: TILE, height: TILE, borderRadius: radius.md }} />
      <View style={{ position: 'absolute', left: spacing.sm, top: TILE - 48, padding: 2, borderRadius: 20, backgroundColor: colors.background }}>
        <Avatar userId={friend.userId} name={name} url={friend.avatarUrl} size={36} background={colors.background} />
      </View>
      <T variant="titleSmall" numberOfLines={1} style={{ marginTop: spacing.sm }}>
        {track}
      </T>
      <T variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>
        {`słucha ${name}`}
      </T>
    </Pressable>
  );
}
