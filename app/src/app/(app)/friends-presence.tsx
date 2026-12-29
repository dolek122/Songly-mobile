import { router } from 'expo-router';
import { FlatList, View } from 'react-native';

import { providerLabel, type FriendNowPlaying } from '../../api/models';
import { useFriendsPresence } from '../../features/useFriendsPresence';
import type { PresenceProblem } from '../../lib/presence';
import { Avatar, Card, EmptyState, Header, Icon, Row, T } from '../../ui/components';
import { colors, radius, spacing, tintFor } from '../../ui/theme';

const STREAM_LIMIT_MESSAGE = 'Masz otwarte strumienie na innych urządzeniach. Ten wróci, gdy któryś z nich wygaśnie.';

export default function FriendsPresenceScreen() {
  const presence = useFriendsPresence();
  const visible = presence.friends.filter((f) => f.status);

  return (
    <View style={{ flex: 1 }}>
      <Header
        title="Znajomi teraz"
        back
        actions={<ConnectionLabel live={presence.live} connecting={presence.connecting} problem={presence.problem} />}
      />
      {visible.length === 0 ? (
        <EmptyState
          icon="headphones"
          message={
            presence.problem === 'TOO_MANY_STREAMS'
              ? STREAM_LIMIT_MESSAGE
              : presence.connecting
                ? 'Łączenie ze strumieniem…'
                : 'Nikt ze znajomych nic teraz nie gra.'
          }
        />
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(f) => f.userId}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
          renderItem={({ item }) => <FriendPresenceCard friend={item} />}
        />
      )}
    </View>
  );
}

function ConnectionLabel({ live, connecting, problem }: { live: boolean; connecting: boolean; problem: PresenceProblem | null }) {
  const [label, color] = live
    ? ['na żywo', colors.accent]
    : problem === 'TOO_MANY_STREAMS'
      ? ['zajęte', colors.error]
      : connecting
        ? ['łączenie…', colors.textSecondary]
        : ['offline', colors.error];
  return (
    <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', gap: 6, alignItems: 'center', paddingRight: spacing.md }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <T variant="labelSmall" color={color}>
        {label}
      </T>
    </View>
  );
}

function FriendPresenceCard({ friend }: { friend: FriendNowPlaying }) {
  const status = friend.status;
  if (!status) return null;
  const label = providerLabel(status.provider);
  return (
    <Card style={{ backgroundColor: tintFor(friend.userId), borderRadius: radius.lg }} onPress={() => router.push({ pathname: '/user/[id]', params: { id: friend.userId } })}>
      <Row style={{ alignItems: 'center' }}>
        <Avatar userId={friend.userId} name={friend.displayName ?? '?'} url={friend.avatarUrl} size={48} background={colors.background} />
        <View style={{ flex: 1 }}>
          <T variant="titleSmall">{friend.displayName ?? 'Użytkownik'}</T>
          <T numberOfLines={2}>{[status.artist, status.title].filter(Boolean).join(' — ')}</T>
          <T variant="labelSmall" color={colors.textSecondary}>
            {status.playing ? label : `${label} · wstrzymane`}
          </T>
        </View>
        {status.playing ? <Icon name="graphic-eq" color={colors.accent} /> : null}
      </Row>
    </Card>
  );
}
