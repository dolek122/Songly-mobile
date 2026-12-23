import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, IconButton, T } from './components';
import { ActionSheet, type MenuItem } from './overlays';
import { colors, spacing } from './theme';

/** Wiersz osoby: awatar, nazwa, podpis i akcje po prawej. */
export function PersonRow({
  userId,
  name,
  avatarUrl,
  subtitle,
  onPress,
  children,
  actions,
  menu,
}: {
  userId: string;
  name: string;
  avatarUrl?: string | null;
  subtitle?: string;
  onPress?: () => void;
  children?: ReactNode;
  /** Przyciski pod wierszem, gdy obok nie zostałoby miejsca na nazwę. */
  actions?: ReactNode;
  menu?: MenuItem[];
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const row = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? 'button' : undefined}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
      >
        <Avatar userId={userId} name={name} url={avatarUrl} size={44} />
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
  if (!actions) return row;
  return (
    <View style={{ paddingBottom: spacing.sm }}>
      {row}
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>{actions}</View>
    </View>
  );
}
