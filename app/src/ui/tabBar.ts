import type { ViewStyle } from 'react-native';

import { spacing } from './theme';

/** Dolny pasek: wyższy od domyślnego, żeby zmieścił owalne tło ikony i podpis. */
export const tabBarStyle = (bottomInset: number, backgroundColor: string, borderTopColor: string): ViewStyle => ({
  height: 64 + bottomInset,
  paddingTop: spacing.xs,
  paddingBottom: bottomInset + spacing.xs,
  backgroundColor,
  borderTopColor,
});
