import { router, Stack } from 'expo-router';
import { useEffect } from 'react';

import { pendingLinks, usePendingLinks } from '../../session/pendingLinks';
import { useSession } from '../../session/SessionProvider';

export const unstable_settings = { initialRouteName: 'login' };

export default function AuthLayout() {
  const { authLink } = usePendingLinks();
  const { setNotice } = useSession();

  // Link z maila otwiera właściwy krok (LaunchedEffect(authLink) w AuthNav).
  useEffect(() => {
    if (!authLink) return;
    const link = pendingLinks.takeAuthLink();
    if (!link) return;
    setNotice(null);
    router.navigate({
      pathname: link.kind === 'verify-email' ? '/register' : '/forgot-password',
      params: { token: link.token, at: String(Date.now()) },
    });
  }, [authLink, setNotice]);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
