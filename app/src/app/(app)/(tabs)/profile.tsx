import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, View } from 'react-native';

import { errorMessage } from '../../../api/errors';
import type { NowPlayingStatus } from '../../../api/models';
import { useMe, useMyGenres } from '../../../features/common';
import { useMyNowPlaying } from '../../../features/nowPlaying';
import { useLegalPages } from '../../../features/legal';
import { isDefaultDisplayName } from '../../../features/profile';
import { useSession } from '../../../session/SessionProvider';
import { Button, Card, Header, Icon, Loader, NavigationRow, onTint, Row, SectionTitle, T, Tags } from '../../../ui/components';
import { Cover } from '../../../ui/Cover';
import { confirm } from '../../../ui/overlays';
import { ProfileHeader } from '../../../ui/ProfileHeader';
import { colors, radius, spacing } from '../../../ui/theme';

export default function ProfileHubScreen() {
  const me = useMe();
  const { gate, signOut } = useSession();
  const legal = useLegalPages();
  const profile = me.data;
  const genres = useMyGenres();
  const nowPlaying = useMyNowPlaying();

  useFocusEffect(
    useCallback(() => {
      void nowPlaying.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const logout = () =>
    confirm({ title: 'Wylogować się?', confirmLabel: 'Wyloguj się', destructive: false, onConfirm: () => signOut() });

  return (
    <View style={{ flex: 1 }}>
      <Header title="Profil" large />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
        {profile ? (
          <ProfileHeader profile={profile}>
            <Button kind="secondary" tone={onTint} icon="edit" label="Edytuj profil" onPress={() => router.push('/edit-profile')} />
          </ProfileHeader>
        ) : me.isPending ? (
          <Loader />
        ) : (
          <>
            <T color={colors.error}>{errorMessage(me.error, 'Nie udało się wczytać profilu')}</T>
            <Button kind="text" label="Spróbuj ponownie" onPress={() => me.refetch()} style={{ alignSelf: 'flex-start' }} />
          </>
        )}

        {profile && isDefaultDisplayName(profile.displayName) ? (
          <Card style={{ marginTop: spacing.md, gap: spacing.sm }}>
            <T>Tę nazwę nadaliśmy automatycznie. Ustaw własną, żeby znajomi mogli Cię znaleźć.</T>
            <Button kind="text" label="Ustaw nazwę" onPress={() => router.push('/edit-profile')} style={{ alignSelf: 'flex-end' }} />
          </Card>
        ) : null}

        {nowPlaying.data ? <NowPlayingCard status={nowPlaying.data.status} /> : null}

        {genres.data ? (
          <>
            <SectionTitle>Ulubione gatunki</SectionTitle>
            {genres.data.length > 0 ? (
              <Tags items={genres.data} />
            ) : (
              <T color={colors.textSecondary}>Dodaj gatunki w edycji profilu, a dopasujemy Ci ludzi o podobnym guście.</T>
            )}
          </>
        ) : null}

        <SectionTitle>Ustawienia</SectionTitle>
        <NavigationRow
          icon="mail-outline"
          title="Powiadomienia e-mail"
          subtitle="Które sprawy mają przychodzić mailem"
          onPress={() => router.push('/mail-preferences')}
        />
        {gate.isAdmin ? (
          <NavigationRow
            icon="admin-panel-settings"
            title="Panel administratora"
            subtitle="Zawieszenia kont i eskalacje banów"
            onPress={() => router.push('/admin')}
          />
        ) : null}
        <NavigationRow icon="description" title="Regulamin" onPress={legal.openTerms} />
        <NavigationRow icon="privacy-tip" title="Polityka prywatności" onPress={legal.openPrivacy} />
        <NavigationRow icon="logout" title="Wyloguj się" onPress={logout} tint={colors.error} chevron={false} />
      </ScrollView>
    </View>
  );
}

function NowPlayingCard({ status }: { status: NowPlayingStatus | null }) {
  const title = status?.title ?? 'Nic teraz nie gra';
  const subtitle = status ? [status.artist, status.playing ? null : 'wstrzymane'].filter(Boolean).join(' · ') : 'Ustaw, czego słuchasz';
  return (
    <Card
      onPress={() => router.navigate('/music')}
      accessibilityLabel={`Teraz słuchasz: ${title}. ${subtitle}`}
      style={{ marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.lg }}
    >
      <Row>
        <Cover imageUrl={status?.imageUrl} title={status?.title ?? ''} style={{ width: 64, height: 64, borderRadius: radius.sm }} />
        <View style={{ flex: 1 }}>
          <T variant="titleMedium" numberOfLines={1}>
            {title}
          </T>
          {subtitle ? (
            <T variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
        <Icon name="chevron-right" color={colors.textSecondary} />
      </Row>
    </Card>
  );
}
