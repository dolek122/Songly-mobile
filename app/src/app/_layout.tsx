import { Outfit_400Regular } from '@expo-google-fonts/outfit/400Regular';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { useFonts } from 'expo-font';
import { Stack, ThemeProvider, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { enableScreens } from 'react-native-screens';

import { refreshQueriesOnForeground } from '../lib/appState';
import { SessionProvider, useSession } from '../session/SessionProvider';
import { Backdrop } from '../ui/components';
import { ToastProvider } from '../ui/overlays';
import { navigationTheme } from '../ui/theme';

void SplashScreen.preventAutoHideAsync();

// Na Androidzie i iOS react-native-screens odpina nieaktywne ekrany. W przeglądarce jest domyślnie
// wyłączone, a wtedy przezroczyste karty zakładek prześwitują przez siebie.
if (Platform.OS === 'web') enableScreens(true);

export default function RootLayout() {
  useEffect(refreshQueriesOnForeground, []);

  const [fontsLoaded, fontsError] = useFonts({ Outfit_400Regular, Outfit_600SemiBold, Outfit_700Bold });
  // Do tego czasu widać ekran startowy; bez czcionki aplikacja działa dalej na systemowej.
  if (!fontsLoaded && !fontsError) return null;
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
