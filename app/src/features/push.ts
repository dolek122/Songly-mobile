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
 * Backend wysyła pushe na Androida przez FCM, a na iOS prosto do APNs — dokładnie takie tokeny
 * daje getDevicePushTokenAsync. Android wymaga google-services.json (patrz README).
 */
async function sendToken(token: Notifications.DevicePushToken) {
  if (typeof token.data === 'string') await api.registerPushDevice(token.data, Platform.OS === 'ios' ? 'IOS' : 'ANDROID');
}

let forgetting: Promise<void> = Promise.resolve();

export function forgetPushDevice(): Promise<void> {
  if (!NOTIFICATIONS_AVAILABLE) return Promise.resolve();
  forgetting = forgetting.then(() => Notifications.unregisterForNotificationsAsync()).catch(() => undefined);
  return forgetting;
}

async function registerDevice() {
  await forgetting;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Powiadomienia',
      description: 'Polubienia, komentarze, zaproszenia i decyzje moderacji',
      importance: AndroidImportance.DEFAULT,
    });
  }
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) await Notifications.requestPermissionsAsync();
  await sendToken(await Notifications.getDevicePushTokenAsync());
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
    // Bez Firebase (Android) albo tokenu APNs (iOS) rejestracja się nie uda — aplikacja działa wtedy bez pushy.
    registerDevice().catch(() => undefined);
    const tokens = Notifications.addPushTokenListener((token) => {
      sendToken(token).catch(() => undefined);
    });
    return () => {
      responses.remove();
      tokens.remove();
    };
  }, []);
}
