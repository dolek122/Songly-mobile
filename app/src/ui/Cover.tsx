import { Image } from 'expo-image';
import type { ImageStyle, StyleProp } from 'react-native';

import { colors, pickFor } from './theme';

export const wavesCover = require('../../assets/covers/waves.png') as number;

const placeholders = [
  wavesCover,
  require('../../assets/covers/bus.png') as number,
  require('../../assets/covers/ripples.png') as number,
];

/** Okładka utworu; bez zdjęcia (np. status wpisany ręcznie) rysunek zastępczy stały dla tytułu. */
export function Cover({ imageUrl, title, style }: { imageUrl?: string | null; title: string; style: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={imageUrl ? { uri: imageUrl } : pickFor(title, placeholders)}
      style={[{ backgroundColor: colors.surfaceVariant }, style]}
      contentFit="cover"
      transition={150}
      accessible={false}
    />
  );
}
