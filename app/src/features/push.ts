import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { api } from '../api/client';
import { pendingLinks } from '../session/pendingLinks';

/** W przeglądarce (podgląd i testy) moduł powiadomień nie działa — tam nic nie podpinamy. */
const NOTIFICATIONS_AVAILABLE = Platform.OS !== 'web';

if (NOTIFICATIONS_AVAILABLE) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Pushe z backendu idą przez FCM (PUSH_PROVIDER=fcm). Na Androidzie token FCM daje
 * getDevicePushTokenAsync — wymaga google-services.json (patrz README). iOS dostałby token APNs,
 * którego FCM nie przyjmie, więc tam pushe zostają wyłączone, jak w poprzedniej aplikacji.
 */
const PUSH_SUPPORTED = Platform.OS === 'android';

async function registerDevice() {
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Powiadomienia',
    description: 'Polubienia, komentarze, zaproszenia i decyzje moderacji',
    importance: AndroidImportance.DEFAULT,
  });
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) await Notifications.requestPermissionsAsync();
  const token = await Notifications.getDevicePushTokenAsync();
  if (typeof token.data === 'string') await api.registerPushDevice(token.data, 'ANDROID');
}

export function usePushNotifications() {
  useEffect(() => {
    if (!NOTIFICATIONS_AVAILABLE) return;
    const open = () => pendingLinks.openNotifications();
    if (Notifications.getLastNotificationResponse()) {
      Notifications.clearLastNotificationResponse();
      open();
    }
    const responses = Notifications.addNotificationResponseReceivedListener(open);
    if (!PUSH_SUPPORTED) return () => responses.remove();

    // Bez skonfigurowanego Firebase rejestracja się nie uda — aplikacja działa wtedy bez pushy.
    registerDevice().catch(() => undefined);
    const tokens = Notifications.addPushTokenListener((token) => {
      if (typeof token.data === 'string') api.registerPushDevice(token.data, 'ANDROID').catch(() => undefined);
    });
    return () => {
      responses.remove();
      tokens.remove();
    };
  }, []);
}
