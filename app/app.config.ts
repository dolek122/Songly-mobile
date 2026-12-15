import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Push na Androidzie idzie przez FCM: plik google-services.json z projektu Firebase
 * (ten sam co w androidApp) podajemy przez GOOGLE_SERVICES_JSON albo kładziemy obok app.json.
 * Bez niego aplikacja działa, tylko nie rejestruje urządzenia do powiadomień.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ?? (existsSync('./google-services.json') ? './google-services.json' : undefined);
  return {
    ...config,
    name: config.name ?? 'Songly',
    slug: config.slug ?? 'songly',
    android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  };
};
