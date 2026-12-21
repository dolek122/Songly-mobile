import { DarkTheme, type Theme } from 'expo-router';

/** Paleta przeniesiona z androidApp/ui/theme/Color.kt. */
export const colors = {
  green: '#1ED760',
  onGreen: '#000000',
  greenContainer: '#14532D',
  onGreenContainer: '#C8F7D8',
  black: '#000000',
  background: '#121212',
  surfaceLow: '#181818',
  surfaceCard: '#1F1F1F',
  surfaceRaised: '#242424',
  surfaceHigh: '#282828',
  surfaceVariant: '#2A2A2A',
  text: '#FFFFFF',
  textSecondary: '#B3B3B3',
  outline: '#727272',
  outlineVariant: '#333333',
  error: '#F15E6C',
  onError: '#000000',
  errorContainer: '#4A1A1F',
  onErrorContainer: '#FFDADC',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const typography = {
  headlineLarge: { fontSize: 32, lineHeight: 40, fontWeight: '700', letterSpacing: -0.5 },
  headlineSmall: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  titleLarge: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  titleMedium: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  titleSmall: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  bodyLarge: { fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontSize: 14, lineHeight: 20 },
  bodySmall: { fontSize: 12, lineHeight: 16 },
  labelLarge: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  labelSmall: { fontSize: 11, lineHeight: 16 },
} as const;

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.green,
    background: 'transparent',
    card: colors.black,
    text: colors.text,
    border: colors.outlineVariant,
    notification: colors.green,
  },
};
