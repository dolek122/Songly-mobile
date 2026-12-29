import { DarkTheme, type Theme } from 'expo-router';

import { defaultCoverPalette } from '../lib/coverColors';

/** Motyw „Fale”: morskie tło, kremowe teksty i pomarańczowy akcent — te same kolory co zastępcza okładka w Muzyce. */
export const colors = {
  accent: defaultCoverPalette.accent,
  onAccent: defaultCoverPalette.onAccent,
  accentSoft: '#7A2B3F',
  onAccentSoft: '#FFF1CF',
  background: defaultCoverPalette.ground,
  bar: defaultCoverPalette.bar,
  sun: '#FFF1CF',
  surfaceLow: '#0A3440',
  surfaceCard: '#144A58',
  surfaceHigh: defaultCoverPalette.panel,
  surfaceVariant: defaultCoverPalette.panel,
  text: defaultCoverPalette.text,
  textSecondary: defaultCoverPalette.muted,
  outline: '#A3C2C7',
  outlineVariant: '#1D5361',
  switchOff: '#4A7682',
  badge: '#B8324A',
  onBadge: '#FFFFFF',
  active: '#FFB3A3',
  error: '#FFB3A3',
  errorContainer: '#6E1F2C',
  onErrorContainer: '#FFE3DC',
} as const;

/** Głębokie kolory z okładek: tła postów, kart i awatarów bez zdjęcia. */
export const tints = ['#7A2B3F', '#2C3474', '#004B59', '#5A2C5E', '#663619'] as const;

const hash = (key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return h;
};

/** Stały wybór z listy dla danego klucza, np. ten sam autor ma zawsze ten sam kolor. */
export const pickFor = <V>(key: string, options: readonly V[]): V => options[hash(key) % options.length]!;

export const tintFor = (key: string) => pickFor(key, tints);

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 12, md: 18, lg: 22, pill: 999 } as const;

/** Każda grubość to osobny plik czcionki, dlatego style ustawiają fontFamily zamiast fontWeight. */
export const fonts = {
  regular: 'Outfit_400Regular',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
} as const;

export const typography = {
  headlineLarge: { fontSize: 34, lineHeight: 40, fontFamily: fonts.bold },
  headlineSmall: { fontSize: 26, lineHeight: 32, fontFamily: fonts.bold },
  titleLarge: { fontSize: 21, lineHeight: 28, fontFamily: fonts.bold },
  titleMedium: { fontSize: 16, lineHeight: 24, fontFamily: fonts.semibold },
  titleSmall: { fontSize: 15, lineHeight: 20, fontFamily: fonts.semibold },
  bodyLarge: { fontSize: 17, lineHeight: 24, fontFamily: fonts.regular },
  bodyMedium: { fontSize: 15, lineHeight: 21, fontFamily: fonts.regular },
  bodySmall: { fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
  labelLarge: { fontSize: 14, lineHeight: 20, fontFamily: fonts.semibold },
  labelSmall: { fontSize: 12, lineHeight: 16, fontFamily: fonts.regular },
} as const;

export const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: 'transparent',
    card: colors.bar,
    text: colors.text,
    border: colors.outlineVariant,
    notification: colors.badge,
  },
};
