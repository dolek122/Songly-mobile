import { Platform } from 'react-native';

export const STAGING_API_URL = 'https://songly-backend-q7zm.onrender.com';

const LOCAL_API_URL = Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080';

/**
 * Adres backendu. Kolejność: zmienna EXPO_PUBLIC_API_URL (np. w .env.local), lokalny backend w trybie
 * deweloperskim (emulator Androida widzi hosta pod 10.0.2.2), staging w buildach wydaniowych.
 */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? LOCAL_API_URL : STAGING_API_URL)).replace(
  /\/+$/,
  '',
);

export const REQUEST_TIMEOUT_MS = 90_000;
