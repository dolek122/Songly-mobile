import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, IconButton, T } from './components';
import { ActionSheet, type MenuItem } from './overlays';
import { colors, spacing } from './theme';

/** Wiersz osoby: awatar, nazwa, podpis i akcje po prawej. */
export function PersonRow({
  name,
  avatarUrl,
  subtitle,
  onPress,
  children,
  menu,
}: {
  name: string;
  avatarUrl?: string | null;
  subtitle?: string;
  onPress?: () => void;
  children?: ReactNode;
  menu?: MenuItem[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
      >
        <Avatar name={name} url={avatarUrl} size={44} />
        <View style={{ flex: 1 }}>
          <T variant="titleSmall" numberOfLines={1}>
            {name}
          </T>
          {subtitle ? (
            <T variant="bodySmall" color={colors.textSecondary} numberOfLines={1}>
              {subtitle}
            </T>
          ) : null}
        </View>
      </Pressable>
      {children}
      {menu && menu.length > 0 ? (
        <>
          <IconButton name="more-vert" label={`Więcej akcji: ${name}`} onPress={() => setMenuOpen(true)} />
          <ActionSheet
            visible={menuOpen}
            title={name}
            onDismiss={() => setMenuOpen(false)}
            items={menu.map((item) => ({
              ...item,
              onPress: () => {
                setMenuOpen(false);
                item.onPress();
              },
            }))}
          />
        </>
      ) : null}
    </View>
  );
}
