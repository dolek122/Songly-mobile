import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';

import { defaultCoverPalette, paletteFromBlurhash, type CoverPalette } from '../lib/coverColors';

/**
 * Paleta ekranu dobrana do okładki. Dopóki nie jest znana (albo gdy nie da się jej policzyć,
 * np. w przeglądarce, gdzie expo-image nie liczy blurhasha), zostaje domyślna.
 */
export function useCoverPalette(imageUrl: string | null | undefined): CoverPalette {
  const query = useQuery({
    queryKey: ['cover-palette', imageUrl],
    queryFn: async () => {
      const blurhash = await Image.generateBlurhashAsync(imageUrl!, [4, 4]);
      return blurhash ? paletteFromBlurhash(blurhash) : defaultCoverPalette;
    },
    enabled: !!imageUrl,
    staleTime: Infinity,
    retry: false,
  });
  return (imageUrl && query.data) || defaultCoverPalette;
}
