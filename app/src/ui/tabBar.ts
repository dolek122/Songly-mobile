import type { ViewStyle } from 'react-native';

import { spacing } from './theme';

/** Dolny pasek: wyższy od domyślnego, żeby zmieścił owalne tło ikony i podpis. `hidden` — szeroki układ strony. */
export const tabBarStyle = (bottomInset: number, backgroundColor: string, borderTopColor: string, hidden = false): ViewStyle => ({
  display: hidden ? 'none' : 'flex',
  height: 64 + bottomInset,
  paddingTop: spacing.xs,
  paddingBottom: bottomInset + spacing.xs,
  backgroundColor,
  borderTopColor,
});
