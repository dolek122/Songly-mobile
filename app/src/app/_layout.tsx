import { Stack, ThemeProvider, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SessionProvider, useSession } from '../session/SessionProvider';
import { Backdrop } from '../ui/components';
import { ToastProvider } from '../ui/overlays';
import { navigationTheme } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={navigationTheme}>
          <SessionProvider>
            <Backdrop>
              <ToastProvider>
                <RootNavigator />
              </ToastProvider>
            </Backdrop>
          </SessionProvider>
          <StatusBar style="light" />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Bramki jak w MainActivity: sprawdzanie sesji → logowanie → zawieszone konto → wybór gatunków → aplikacja.
 * Warunki wykluczają się, więc zawsze widać dokładnie jedną gałąź.
 */
function RootNavigator() {
  const { status, gate } = useSession();
  const signedIn = status === 'signedIn';
  const resolving = status === 'loading' || (signedIn && gate.suspended === null);

  useEffect(() => {
    if (!resolving) void SplashScreen.hideAsync();
  }, [resolving]);

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' }, animation: 'fade' }}>
      <Stack.Protected guard={resolving}>
        <Stack.Screen name="splash" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && gate.suspended === true}>
        <Stack.Screen name="suspended" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && gate.suspended === false && gate.onboarding}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && gate.suspended === false && !gate.onboarding}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}
