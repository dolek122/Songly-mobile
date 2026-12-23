import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { pendingLinks, usePendingLinks } from '../../session/pendingLinks';
import { useSession } from '../../session/SessionProvider';
import { WaveSky } from '../../ui/components';

export const unstable_settings = { anchor: 'login' };

export default function AuthLayout() {
  const { authLink } = usePendingLinks();
  const { setNotice } = useSession();
  const insets = useSafeAreaInsets();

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
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <WaveSky style={{ height: insets.top + 104 }} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="forgot-password" />
      </Stack>
    </View>
  );
}
