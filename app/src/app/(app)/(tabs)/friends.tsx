import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useId, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, TextInput, View } from 'react-native';

import { api } from '../../../api/client';
import { errorMessage } from '../../../api/errors';
import type { BlockedUser, Friend, FriendRequest, UserSearchResult } from '../../../api/models';
import { formatDate, relativeTime } from '../../../lib/relativeTime';
import { usePagedList } from '../../../features/common';
import {
  Button,
  EmptyState,
  Header,
  Icon,
  IconButton,
  Loader,
  SectionTitle,
  T,
  teardrop,
} from '../../../ui/components';
import { confirm, useToast } from '../../../ui/overlays';
import { PersonRow } from '../../../ui/PersonRow';
import { colors, fonts, radius, spacing } from '../../../ui/theme';

const PAGE_SIZE = 20;

const friendKeys = {
  all: ['friends'] as const,
  list: ['friends', 'list'] as const,
  incoming: ['friends', 'incoming'] as const,
  outgoing: ['friends', 'outgoing'] as const,
  blocked: ['blocked'] as const,
};

const openUser = (userId: string) => router.push({ pathname: '/user/[id]', params: { id: userId } });

export default function FriendsScreen() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const friends = usePagedList(friendKeys.list, (p) => api.friends(p, PAGE_SIZE), (f: Friend) => f.userId, {
    errorAction: 'Nie udało się wczytać znajomych',
  });
  const incoming = usePagedList(friendKeys.incoming, (p) => api.friendRequests('INCOMING', p, PAGE_SIZE), (r: FriendRequest) => r.id);
  const outgoing = usePagedList(friendKeys.outgoing, (p) => api.friendRequests('OUTGOING', p, PAGE_SIZE), (r: FriendRequest) => r.id);
  const blocked = usePagedList(friendKeys.blocked, (p) => api.blockedUsers(p, PAGE_SIZE), (b: BlockedUser) => b.userId);

  const [query, setQuery] = useState('');
  const searchInputId = useId();
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(
    () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: friendKeys.all }),
        queryClient.invalidateQueries({ queryKey: friendKeys.blocked }),
      ]),
    [queryClient],
  );

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const search = async () => {
    const q = query.trim();
    if (!q || searching) return;
    setSearching(true);
    try {
      setResults((await api.searchUsers(q)).content);
      setSearched(true);
    } catch (e) {
      toast(errorMessage(e, 'Nie udało się wyszukać'));
    } finally {
      setSearching(false);
    }
  };

  const run = async (success: string, failure: string, action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await reload();
      toast(success);
    } catch (e) {
      toast(errorMessage(e, `Nie udało się ${failure}`));
    } finally {
      setBusy(false);
    }
  };

  const dropResult = (userId: string) => setResults((r) => r.filter((x) => x.userId !== userId));

  const block = (userId: string, name: string) =>
    confirm({
      title: `Zablokować ${name}?`,
      message:
        'Nie zobaczycie nawzajem swoich postów i komentarzy. Znajomość i oczekujące zaproszenia zostaną usunięte.',
      confirmLabel: 'Zablokuj',
      onConfirm: () =>
        run('Zablokowano', 'zablokować użytkownika', async () => {
          await api.blockUser(userId);
          dropResult(userId);
          void queryClient.invalidateQueries({ queryKey: ['feed'] });
        }),
    });

  const pullToRefresh = async () => {
    setRefreshing(true);
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  };

  const header = <Header title="Znajomi" large />;

  if (friends.isLoading) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <Loader />
      </View>
    );
  }
  if (friends.error) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <EmptyState icon="cloud-off" message={friends.error} action={<Button label="Spróbuj ponownie" onPress={() => void reload()} />} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {header}
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.xs }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullToRefresh} tintColor={colors.accent} colors={[colors.accent]} />}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            backgroundColor: colors.surfaceHigh,
            borderRadius: radius.pill,
            paddingLeft: spacing.lg,
            marginBottom: spacing.sm,
          }}
        >
          <TextInput
            value={query}
            onChangeText={(v) => {
              setQuery(v);
              if (!v.trim()) {
                setResults([]);
                setSearched(false);
              }
            }}
            placeholder="Znajdź ludzi po nazwie"
            accessibilityLabel="Znajdź ludzi po nazwie"
            testID="Znajdź ludzi po nazwie"
            nativeID={searchInputId}
            placeholderTextColor={colors.outline}
            selectionColor={colors.accent}
            returnKeyType="search"
            onSubmitEditing={search}
            style={{ flex: 1, color: colors.text, paddingVertical: spacing.md, fontSize: 16, fontFamily: fonts.regular }}
          />
          {searching ? (
            <View style={{ padding: spacing.md }}>
              <Loader size="small" />
            </View>
          ) : (
            <IconButton name="search" label="Szukaj" onPress={search} disabled={!query.trim()} />
          )}
        </View>

        {results.map((r) => (
          <PersonRow
            key={`sr-${r.userId}`}
            userId={r.userId}
            name={r.displayName}
            avatarUrl={r.avatarUrl}
            onPress={() => openUser(r.userId)}
            menu={[{ label: 'Zablokuj', icon: 'block', danger: true, onPress: () => block(r.userId, r.displayName) }]}
          >
            <Button
              label="Zaproś"
              disabled={busy}
              onPress={() =>
                run('Wysłano zaproszenie', 'wysłać zaproszenia', async () => {
                  await api.sendFriendRequest(r.userId);
                  dropResult(r.userId);
                })
              }
            />
          </PersonRow>
        ))}
        {searched && results.length === 0 ? <Hint>Brak użytkowników dla tej frazy.</Hint> : null}

        <MatchesCard />

        {incoming.items.length > 0 ? (
          <>
            <SectionTitle>{`Zaproszenia (${incoming.items.length})`}</SectionTitle>
            {incoming.items.map((r) => (
              <PersonRow
                key={`in-${r.id}`}
                userId={r.requesterId}
                name={r.requesterDisplayName}
                avatarUrl={r.requesterAvatarUrl}
                subtitle={relativeTime(r.createdAt)}
                onPress={() => openUser(r.requesterId)}
                actions={
                  <>
                    <Button label="Akceptuj" disabled={busy} onPress={() => run('Zaakceptowano', 'zaakceptować zaproszenia', () => api.acceptFriendRequest(r.id))} style={{ flex: 1 }} />
                    <Button kind="secondary" label="Odrzuć" disabled={busy} onPress={() => run('Odrzucono', 'odrzucić zaproszenia', () => api.declineFriendRequest(r.id))} style={{ flex: 1 }} />
                  </>
                }
              />
            ))}
            <SectionFooter list={incoming} />
          </>
        ) : null}

        <SectionTitle>Znajomi</SectionTitle>
        {friends.items.length === 0 ? <Hint>Nie masz jeszcze znajomych.</Hint> : null}
        {friends.items.map((f) => (
          <PersonRow
            key={`fr-${f.userId}`}
            userId={f.userId}
            name={f.displayName}
            avatarUrl={f.avatarUrl}
            subtitle={`znajomi od ${formatDate(f.friendsSince)}`}
            onPress={() => openUser(f.userId)}
            menu={[
              {
                label: 'Usuń ze znajomych',
                icon: 'person-remove',
                onPress: () =>
                  confirm({
                    title: `Usunąć ${f.displayName} ze znajomych?`,
                    confirmLabel: 'Usuń',
                    onConfirm: () => run('Usunięto znajomego', 'usunąć znajomego', () => api.removeFriend(f.userId)),
                  }),
              },
              { label: 'Zablokuj', icon: 'block', danger: true, onPress: () => block(f.userId, f.displayName) },
            ]}
          />
        ))}
        <SectionFooter list={friends} />

        {outgoing.items.length > 0 ? (
          <>
            <SectionTitle>Wysłane zaproszenia</SectionTitle>
            {outgoing.items.map((r) => (
              <PersonRow
                key={`out-${r.id}`}
                userId={r.addresseeId}
                name={r.addresseeDisplayName}
                avatarUrl={r.addresseeAvatarUrl}
                subtitle={`wysłane ${relativeTime(r.createdAt)}`}
                onPress={() => openUser(r.addresseeId)}
              >
                <Button kind="secondary" label="Anuluj" disabled={busy} onPress={() => run('Anulowano', 'anulować zaproszenia', () => api.cancelFriendRequest(r.id))} />
              </PersonRow>
            ))}
            <SectionFooter list={outgoing} />
          </>
        ) : null}

        {blocked.items.length > 0 ? (
          <>
            <SectionTitle>Zablokowani</SectionTitle>
            {blocked.items.map((b) => (
              <PersonRow key={`bl-${b.userId}`} userId={b.userId} name={b.displayName} subtitle={`zablokowano ${relativeTime(b.blockedAt)}`}>
                <Button kind="secondary" label="Odblokuj" disabled={busy} onPress={() => run('Odblokowano', 'odblokować użytkownika', () => api.unblockUser(b.userId))} />
              </PersonRow>
            ))}
            <SectionFooter list={blocked} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <T color={colors.textSecondary} style={{ paddingVertical: spacing.sm }}>
      {children}
    </T>
  );
}

function SectionFooter({
  list,
}: {
  list: { isLoadingMore: boolean; appendError: string | null; hasMore: boolean; loadMore: () => void; retryMore: () => void };
}) {
  if (list.isLoadingMore) return <Loader size="small" />;
  if (list.appendError)
    return (
      <View style={{ alignItems: 'center' }}>
        <T variant="bodySmall">{list.appendError}</T>
        <Button kind="text" label="Ponów" onPress={list.retryMore} />
      </View>
    );
  if (list.hasMore) return <Button kind="text" label="Pokaż więcej" onPress={list.loadMore} />;
  return null;
}

function MatchesCard() {
  return (
    <Pressable
      onPress={() => router.push('/matches')}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        padding: spacing.lg,
        marginVertical: spacing.md,
        borderRadius: radius.lg,
        backgroundColor: colors.accentSoft,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={[teardrop(44), { backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }]}>
        <Icon name="auto-awesome" color={colors.onAccent} />
      </View>
      <View style={{ flex: 1 }}>
        <T variant="titleMedium">Dopasowani</T>
        <T variant="bodySmall" color={colors.onAccentSoft}>
          Osoby o podobnym guście muzycznym
        </T>
      </View>
      <Icon name="chevron-right" color={colors.onAccentSoft} />
    </Pressable>
  );
}
