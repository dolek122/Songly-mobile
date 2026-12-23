import { Platform } from 'react-native';

/** Strona otwarta w przeglądarce telefonu — tam link z maila może trafić do zainstalowanej aplikacji. */
export function isPhoneBrowser(): boolean {
  return Platform.OS === 'web' && /Android|iPhone|iPad|iPod/i.test(globalThis.navigator?.userAgent ?? '');
}
