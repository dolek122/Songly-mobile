import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { errorMessage } from '../../../api/errors';
import { useMe } from '../../../features/common';
import { useLegalPages } from '../../../features/legal';
import { isDefaultDisplayName } from '../../../features/profile';
import { useSession } from '../../../session/SessionProvider';
import { Avatar, Button, Card, Header, Loader, NavigationRow, Row, T } from '../../../ui/components';
import { confirm } from '../../../ui/overlays';
import { colors, spacing } from '../../../ui/theme';

export default function ProfileHubScreen() {
  const me = useMe();
  const { gate, signOut } = useSession();
  const legal = useLegalPages();
  const profile = me.data;

  const logout = () =>
    confirm({ title: 'Wylogować się?', confirmLabel: 'Wyloguj się', destructive: false, onConfirm: () => signOut() });

  return (
    <View style={{ flex: 1 }}>
      <Header title="Profil" large />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
        <Row gap={spacing.lg} style={{ alignItems: 'center' }}>
          <Avatar name={profile?.displayName ?? ''} url={profile?.avatarUrl} size={88} />
          <View style={{ flex: 1, gap: spacing.xs }}>
            {profile ? (
              <>
                <T variant="headlineSmall" numberOfLines={2}>
                  {profile.displayName}
                </T>
                {profile.bio ? (
                  <T color={colors.textSecondary} numberOfLines={3}>
                    {profile.bio}
                  </T>
                ) : null}
              </>
            ) : me.isPending ? (
              <Loader size="small" />
            ) : (
              <>
                <T color={colors.error}>{errorMessage(me.error, 'Nie udało się wczytać profilu')}</T>
                <Button kind="text" label="Spróbuj ponownie" onPress={() => me.refetch()} style={{ alignSelf: 'flex-start' }} />
              </>
            )}
          </View>
        </Row>

        {profile && isDefaultDisplayName(profile.displayName) ? (
          <Card style={{ marginTop: spacing.md, gap: spacing.sm }}>
            <T>Tę nazwę nadaliśmy automatycznie. Ustaw własną, żeby znajomi mogli Cię znaleźć.</T>
            <Button kind="text" label="Ustaw nazwę" onPress={() => router.push('/edit-profile')} style={{ alignSelf: 'flex-end' }} />
          </Card>
        ) : null}

        <Button
          kind="secondary"
          icon="edit"
          label="Edytuj profil"
          onPress={() => router.push('/edit-profile')}
          style={{ marginVertical: spacing.md }}
        />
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
