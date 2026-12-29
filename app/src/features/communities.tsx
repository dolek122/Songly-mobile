import { View } from 'react-native';

import { T } from '../ui/components';
import { colors, radius } from '../ui/theme';

export const communityKeys = {
  all: ['communities'] as const,
  list: (tab: 'ALL' | 'MINE') => ['communities', 'list', tab] as const,
  detail: (id: string) => ['communities', 'detail', id] as const,
  members: (id: string) => ['communities', 'members', id] as const,
};

export const membersLabel = (count: number) => (count === 1 ? '1 członek' : `${count} członków`);

/** Kafelek z pierwszą literą nazwy społeczności (CommunityTile), na karcie w jej kolorze. */
export function CommunityTile({ name, size = 52 }: { name: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.md,
        backgroundColor: colors.background,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <T variant={size >= 52 ? 'titleLarge' : 'titleMedium'} color={colors.text}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </T>
    </View>
  );
}
