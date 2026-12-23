import { router, Stack, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { pendingLinks, usePendingLinks } from '../../session/pendingLinks';
import { useSession } from '../../session/SessionProvider';
import { Button, T } from '../../ui/components';
import { Dialog } from '../../ui/overlays';
import { isPhoneBrowser } from '../../web/device';
import { takeInitialPath } from '../../web/initialLink';

export const unstable_settings = { anchor: 'login' };

export default function AuthLayout() {
  const { authLink } = usePendingLinks();
  const { setNotice } = useSession();
  // Na telefonie link z maila otwiera stronę — zanim zużyjemy token, pytamy, czy nie woli aplikacji.
  const [askAboutApp, setAskAboutApp] = useState(isPhoneBrowser);
  const choosing = askAboutApp && authLink != null;

  // Strona otwarta wprost na rejestracji albo resecie hasła.
  useEffect(() => {
    const path = takeInitialPath('auth');
    if (path) router.navigate(path as Href);
  }, []);

  // Link z maila otwiera właściwy krok (LaunchedEffect(authLink) w AuthNav).
  useEffect(() => {
    if (!authLink || choosing) return;
    const link = pendingLinks.takeAuthLink();
    if (!link) return;
    setNotice(null);
    router.navigate({
      pathname: link.kind === 'verify-email' ? '/register' : '/forgot-password',
      params: { token: link.token, at: String(Date.now()) },
    });
  }, [authLink, choosing, setNotice]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />
      </Stack>
      <Dialog
        visible={choosing}
        title="Masz aplikację Songly?"
        onDismiss={() => setAskAboutApp(false)}
        actions={
          <>
            <Button kind="text" label="Zostań w przeglądarce" onPress={() => setAskAboutApp(false)} />
            <Button
              kind="text"
              label="Otwórz aplikację"
              onPress={() => authLink && window.location.assign(`songly://${authLink.kind}?token=${authLink.token}`)}
            />
          </>
        }
      >
        <T>Ten link możesz otworzyć w aplikacji na telefonie albo dokończyć tutaj, w przeglądarce.</T>
      </Dialog>
    </>
  );
}
