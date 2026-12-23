import { Platform, useWindowDimensions } from 'react-native';

const WIDE_MIN_WIDTH = 900;

/** Szeroki układ strony (menu z boku zamiast zakładek na dole) — tylko w przeglądarce na dużym ekranie. */
export function useWideLayout(): boolean {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_MIN_WIDTH;
}
