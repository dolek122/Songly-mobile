import { router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { pendingLinks, usePendingLinks } from '../../session/pendingLinks';
import { usePushNotifications } from '../../features/push';
import { useSession } from '../../session/SessionProvider';
import { Button, T } from '../../ui/components';
import { Dialog } from '../../ui/overlays';

export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  const session = useSession();
  const links = usePendingLinks();
  usePushNotifications();

  // Powrót z autoryzacji Spotify otwiera zakładkę Muzyka, która dokończy podłączanie.
  useEffect(() => {
    if (links.spotify) router.navigate('/music');
  }, [links.spotify]);

  // Dotknięcie powiadomienia push otwiera listę powiadomień.
  useEffect(() => {
    if (links.openNotifications && pendingLinks.takeOpenNotifications()) router.navigate('/notifications');
  }, [links.openNotifications]);

  const authLink = links.authLink;

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="new-post" options={{ presentation: 'modal' }} />
      </Stack>
      <Dialog
        visible={authLink != null}
        title="Otworzyć link z maila?"
        onDismiss={() => pendingLinks.clearAuthLink()}
        actions={
          <>
            <Button kind="text" label="Anuluj" onPress={() => pendingLinks.clearAuthLink()} />
            {/* Link zostaje w kolejce — po wylogowaniu odbierze go ekran rejestracji albo resetu hasła. */}
            <Button kind="text" label="Wyloguj się" onPress={() => session.signOut()} />
          </>
        }
      >
        <T>
          To urządzenie jest zalogowane do Songly. Żeby{' '}
          {authLink?.kind === 'verify-email' ? 'potwierdzić adres z tego linku' : 'ustawić nowe hasło z tego linku'}, trzeba
          się najpierw wylogować.
        </T>
      </Dialog>
    </>
  );
}
