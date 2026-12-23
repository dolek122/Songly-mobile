import { DefaultTheme, type Theme } from 'expo-router';

/** Motyw „Okładka”: białe tło, atramentowy akcent, a kolor dają okładki i pastelowe karty postów. */
export const colors = {
  accent: '#101820',
  onAccent: '#FFFFFF',
  accentSoft: '#DDE1FA',
  onAccentSoft: '#101820',
  background: '#FFFFFF',
  surfaceLow: '#F7F8F9',
  surfaceCard: '#F2F4F6',
  surfaceHigh: '#E6EAED',
  surfaceVariant: '#E6EAED',
  text: '#101820',
  textSecondary: '#45505A',
  outline: '#5A656F',
  outlineVariant: '#E1E5E8',
  switchOff: '#C3CAD0',
  badge: '#C93B22',
  active: '#B3261E',
  error: '#B3261E',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#5C1410',
} as const;

/** Pastelowe tła postów i awatarów bez zdjęcia. */
export const tints = ['#FFE2C4', '#DDE1FA', '#D3EDE0', '#FBDDE5', '#FAEBB4'] as const;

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
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.accent,
    background: 'transparent',
    card: colors.background,
    text: colors.text,
    border: colors.outlineVariant,
    notification: colors.badge,
  },
};
