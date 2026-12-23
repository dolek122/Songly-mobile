import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { api } from '../../api/client';
import { errorMessage } from '../../api/errors';
import { matchConfidenceLevel, matchScorePercent, type Match, type MatchConfidence } from '../../api/models';
import { usePagedList } from '../../features/common';
import { Avatar, Button, Card, Centered, EmptyState, Header, ListFooter, Row, T } from '../../ui/components';
import { useToast } from '../../ui/overlays';
import { colors, radius, spacing } from '../../ui/theme';

const confidenceLabel: Record<MatchConfidence, string> = {
  LOW: 'mało danych',
  MEDIUM: 'średnia pewność',
  HIGH: 'duża pewność',
};

export default function MatchesScreen() {
  const toast = useToast();
  const list = usePagedList(['matches'], (p) => api.matches(p, 20), (m: Match) => m.userId, {
    errorAction: 'Nie udało się wczytać dopasowań',
  });
  const genres = useQuery({
    queryKey: ['genres'],
    queryFn: async () => new Map((await api.genres(0, 100)).content.map((g) => [g.id, g.name])),
    staleTime: 60 * 60_000,
  });
  const [invited, setInvited] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const invite = async (userId: string) => {
    if (busy || invited.has(userId)) return;
    setBusy(true);
    try {
      await api.sendFriendRequest(userId);
      setInvited((s) => new Set(s).add(userId));
      toast('Wysłano zaproszenie');
    } catch (e) {
      toast(errorMessage(e, 'Nie udało się wysłać zaproszenia'));
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (list.isLoading) body = <Centered />;
  else if (list.error)
    body = (
      <Centered>
        <T>{list.error}</T>
        <Button label="Spróbuj ponownie" onPress={() => list.refresh()} />
      </Centered>
    );
  else if (list.items.length === 0)
    body = (
      <EmptyState
        icon="auto-awesome"
        message="Brak nowych osób o podobnym guście. Znajomych tu nie pokazujemy. Sprawdź, czy masz wybrane ulubione gatunki w profilu, albo zajrzyj później."
      />
    );
  else
    body = (
      <FlatList
        data={list.items}
        keyExtractor={(m) => m.userId}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl refreshing={list.isRefreshing} onRefresh={() => void list.refresh()} tintColor={colors.accent} colors={[colors.accent]} />
        }
        renderItem={({ item }) => (
          <MatchCard
            match={item}
            genreNames={item.sharedGenreIds.map((id) => genres.data?.get(id)).filter((n): n is string => !!n)}
            invited={invited.has(item.userId)}
            disabled={busy}
            onInvite={() => invite(item.userId)}
          />
        )}
        ListFooterComponent={<ListFooter loading={list.isLoadingMore} error={list.appendError} onRetry={list.retryMore} />}
      />
    );

  return (
    <View style={{ flex: 1 }}>
      <Header title="Dopasowani" back />
      {body}
    </View>
  );
}

function MatchCard({
  match,
  genreNames,
  invited,
  disabled,
  onInvite,
}: {
  match: Match;
  genreNames: string[];
  invited: boolean;
  disabled: boolean;
  onInvite: () => void;
}) {
  return (
    <Card style={{ gap: spacing.sm }}>
      <Row style={{ alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: match.userId } })}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
        >
          <Avatar name={match.displayName} url={match.avatarUrl} />
          <T variant="titleSmall" style={{ flex: 1 }} numberOfLines={1}>
            {match.displayName}
          </T>
        </Pressable>
        <View style={{ alignItems: 'flex-end' }}>
          <T variant="titleLarge" color={colors.accent}>{`${matchScorePercent(match)}%`}</T>
          <T variant="labelSmall" color={colors.textSecondary}>
            {confidenceLabel[matchConfidenceLevel(match)]}
          </T>
        </View>
      </Row>
      {genreNames.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
          {genreNames.map((name) => (
            <View
              key={name}
              style={{ borderRadius: radius.sm, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
            >
              <T variant="bodySmall">{name}</T>
            </View>
          ))}
        </View>
      ) : null}
      {invited ? (
        <T variant="bodySmall" color={colors.textSecondary} style={{ alignSelf: 'flex-end' }}>
          Zaproszenie wysłane
        </T>
      ) : (
        <Button icon="person-add" label="Zaproś do znajomych" disabled={disabled} onPress={onInvite} style={{ alignSelf: 'flex-end' }} />
      )}
    </Card>
  );
}
