import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { api } from '../../../api/client';
import { errorMessage, isApiError } from '../../../api/errors';
import type { FriendshipStatus, PublicProfile } from '../../../api/models';
import { REFETCH_ON_OPEN, useMyUserId } from '../../../features/common';
import { PostList } from '../../../features/PostList';
import { postKeys } from '../../../features/posts';
import { useSession } from '../../../session/SessionProvider';
import {
  Avatar,
  Button,
  Card,
  Centered,
  ErrorText,
  Header,
  Pill,
  Row,
  SectionTitle,
  T,
  TextField,
} from '../../../ui/components';
import { Dialog } from '../../../ui/overlays';
import { colors, spacing } from '../../../ui/theme';

type ProfileData = { profile: PublicProfile; blocked: boolean; friendship: FriendshipStatus };

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyUserId();
  const { gate } = useSession();
  const isSelf = me === id;
  const query = useQuery({
    queryKey: ['profile', id],
    queryFn: async (): Promise<ProfileData> => {
      const profile = await api.profile(id);
      if ((await api.currentUserId().catch(() => null)) === id) return { profile, blocked: false, friendship: 'NONE' };
      const [blocked, friendship] = await Promise.all([
        api.isBlocking(id).catch(() => false),
        api.friendshipStatus(id).catch((): FriendshipStatus => 'NONE'),
      ]);
      return { profile, blocked, friendship };
    },
    ...REFETCH_ON_OPEN,
  });

  if (query.isPending || !query.data) {
    const notFound = isApiError(query.error) && query.error.status === 404;
    return (
      <View style={{ flex: 1 }}>
        <Header title="" back />
        <Centered>
          {query.isPending ? null : (
            <>
              <T>
                {notFound ? 'Nie znaleziono tego użytkownika.' : errorMessage(query.error, 'Nie udało się wczytać profilu')}
              </T>
              {notFound ? null : <Button kind="text" label="Spróbuj ponownie" onPress={() => query.refetch()} />}
            </>
          )}
        </Centered>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={query.data.profile.displayName} back />
      <PostList
        queryKey={postKeys.byAuthor(id)}
        fetchPage={(page) => api.postsByAuthor(id, page)}
        enabled={!query.data.blocked}
        emptyText={
          query.data.blocked ? 'Odblokuj tę osobę, żeby zobaczyć jej posty.' : 'Ten użytkownik nie opublikował jeszcze żadnego posta.'
        }
        onRefresh={() => query.refetch()}
        refetchOnOpen
        header={
          <View style={{ gap: spacing.lg, marginBottom: spacing.md }}>
            <ProfileContent data={query.data} isSelf={isSelf} />
            {gate.isAdmin && !isSelf ? <AdminActions userId={id} /> : null}
            <SectionTitle>Posty</SectionTitle>
          </View>
        }
      />
    </View>
  );
}

function ProfileContent({ data, isSelf }: { data: ProfileData; isSelf: boolean }) {
  const queryClient = useQueryClient();
  const { profile } = data;
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [blockDialog, setBlockDialog] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [blockMessage, setBlockMessage] = useState<string | null>(null);

  const update = (change: Partial<ProfileData>) =>
    queryClient.setQueryData<ProfileData>(['profile', profile.userId], (d) => (d ? { ...d, ...change } : d));

  const setBlocked = (blocked: boolean) => {
    queryClient.removeQueries({ queryKey: postKeys.byAuthor(profile.userId) });
    update({ blocked, friendship: 'NONE' });
    for (const queryKey of [['friends'], ['blocked'], ['matches'], ['posts'], ['comments'], postKeys.feed]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const invite = async () => {
    if (inviting) return;
    setInviting(true);
    setInviteError(null);
    try {
      const request = await api.sendFriendRequest(profile.userId);
      update({ friendship: request.status === 'ACCEPTED' ? 'FRIENDS' : 'REQUEST_SENT' });
      void queryClient.invalidateQueries({ queryKey: ['friends'] });
    } catch (e) {
      setInviteError(errorMessage(e, 'Nie udało się wysłać zaproszenia'));
    } finally {
      setInviting(false);
    }
  };

  const block = async () => {
    setBlocking(true);
    setBlockMessage(null);
    try {
      await api.blockUser(profile.userId);
      setBlocked(true);
      setInviteError(null);
      setBlockMessage('Zablokowano. Nie zobaczycie nawzajem swoich postów i nie możecie się zaczepiać.');
    } catch (e) {
      setBlockMessage(errorMessage(e, 'Nie udało się zablokować'));
    } finally {
      setBlocking(false);
      setBlockDialog(false);
    }
  };

  const unblock = async () => {
    setBlocking(true);
    setBlockMessage(null);
    try {
      await api.unblockUser(profile.userId);
      setBlocked(false);
      setBlockMessage('Odblokowano. Jeśli byliście znajomymi, zaproszenie trzeba wysłać od nowa.');
    } catch (e) {
      setBlockMessage(errorMessage(e, 'Nie udało się odblokować'));
    } finally {
      setBlocking(false);
    }
  };

  const blockText = blockMessage ?? (data.blocked ? 'Blokujesz tę osobę.' : null);

  return (
    <View style={{ gap: spacing.md }}>
      <Row gap={spacing.lg} style={{ alignItems: 'center' }}>
        <Avatar name={profile.displayName} url={profile.avatarUrl} size={88} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <T variant="headlineSmall" numberOfLines={2}>
            {profile.displayName}
          </T>
          {profile.bio ? <T color={colors.textSecondary}>{profile.bio}</T> : null}
        </View>
      </Row>

      {!isSelf && !data.blocked ? (
        <Row style={{ alignItems: 'center', flexWrap: 'wrap' }}>
          {data.friendship === 'FRIENDS' || data.friendship === 'REQUEST_SENT' ? (
            <T color={colors.accent}>{data.friendship === 'FRIENDS' ? 'Jesteście znajomymi' : 'Zaproszenie wysłane'}</T>
          ) : (
            <Button
              icon="person-add"
              label={inviting ? 'Wysyłanie…' : data.friendship === 'REQUEST_RECEIVED' ? 'Przyjmij zaproszenie' : 'Wyślij zaproszenie'}
              busy={inviting}
              onPress={invite}
            />
          )}
        </Row>
      ) : null}
      <ErrorText>{inviteError}</ErrorText>

      {!isSelf ? (
        <Row style={{ alignItems: 'center' }}>
          {blockText ? (
            <T variant="bodySmall" color={colors.textSecondary} style={{ flex: 1 }}>
              {blockText}
            </T>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {data.blocked ? (
            <Button kind="secondary" label={blocking ? 'Odblokowywanie…' : 'Odblokuj'} disabled={blocking} onPress={unblock} />
          ) : (
            <Button kind="dangerText" icon="block" label="Zablokuj" disabled={blocking} onPress={() => setBlockDialog(true)} />
          )}
        </Row>
      ) : null}

      <SectionTitle>Ulubione gatunki</SectionTitle>
      {profile.favoriteGenres.length === 0 ? (
        <T color={colors.textSecondary}>Ten użytkownik nie wybrał jeszcze gatunków.</T>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {profile.favoriteGenres.map((g) => (
            <Pill key={g.id} label={g.name} selected onPress={() => {}} disabled />
          ))}
        </View>
      )}

      <Dialog
        visible={blockDialog}
        title={`Zablokować ${profile.displayName}?`}
        onDismiss={() => !blocking && setBlockDialog(false)}
        actions={
          <>
            <Button kind="text" label="Anuluj" disabled={blocking} onPress={() => setBlockDialog(false)} />
            <Button kind="dangerText" label={blocking ? 'Blokowanie…' : 'Zablokuj'} disabled={blocking} onPress={block} />
          </>
        }
      >
        <T>
          Nie zobaczycie nawzajem swoich postów i komentarzy, nie będziecie mogli się zaczepiać ani zapraszać. Znajomość i
          oczekujące zaproszenia zostaną usunięte — po odblokowaniu nie wrócą same.
        </T>
      </Dialog>
    </View>
  );
}

const SUSPEND_DURATIONS: (number | null)[] = [1, 7, 30, null];

function AdminActions({ userId }: { userId: string }) {
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [dialog, setDialog] = useState(false);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState<number | null>(7);
  const [error, setError] = useState<string | null>(null);

  const canSuspend = reason.trim().length > 0 && reason.length <= 500 && !running;

  const suspend = async () => {
    if (!canSuspend) return;
    setRunning(true);
    setError(null);
    try {
      await api.suspendUser(userId, reason.trim(), days);
      setDialog(false);
      setMessage('Konto zawieszone');
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się zawiesić konta'));
    } finally {
      setRunning(false);
    }
  };

  const grantAdmin = async () => {
    setRunning(true);
    setMessage(null);
    try {
      await api.grantAdmin(userId);
      setMessage('Nadano rolę administratora');
    } catch (e) {
      setMessage(errorMessage(e, 'Nie udało się nadać roli'));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card style={{ gap: spacing.sm }}>
      <T variant="titleSmall">Administracja</T>
      <Row gap={spacing.sm} style={{ flexWrap: 'wrap' }}>
        <Button
          kind="danger"
          label="Zawieś konto"
          disabled={running}
          onPress={() => {
            setReason('');
            setDays(7);
            setError(null);
            setDialog(true);
          }}
        />
        <Button kind="secondary" label="Nadaj rolę admina" disabled={running} onPress={grantAdmin} />
        <Button
          kind="text"
          label="Historia moderacji"
          onPress={() => router.push({ pathname: '/admin', params: { section: 'LOG', userId } })}
        />
      </Row>
      {message ? (
        <T variant="bodySmall" color={colors.textSecondary}>
          {message}
        </T>
      ) : null}
      <Dialog
        visible={dialog}
        title="Zawiesić konto?"
        onDismiss={() => !running && setDialog(false)}
        actions={
          <>
            <Button kind="text" label="Anuluj" disabled={running} onPress={() => setDialog(false)} />
            <Button kind="dangerText" label={running ? 'Zawieszanie…' : 'Zawieś'} disabled={!canSuspend} onPress={suspend} />
          </>
        }
      >
        <T variant="bodySmall">Zawieszenie odcina od całej aplikacji i ukrywa treści tej osoby. Powód zobaczy zawieszony.</T>
        <Row gap={spacing.xs} style={{ flexWrap: 'wrap' }}>
          {SUSPEND_DURATIONS.map((d) => (
            <Pill key={String(d)} label={d == null ? 'Na zawsze' : `${d} d`} selected={days === d} onPress={() => setDays(d)} />
          ))}
        </Row>
        <TextField
          label="Powód (wymagany)"
          value={reason}
          onChangeText={(v) => {
            setReason(v);
            setError(null);
          }}
          multiline
          maxLength={500}
          editable={!running}
          error={error}
        />
      </Dialog>
    </Card>
  );
}
