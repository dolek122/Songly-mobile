import { useQuery } from '@tanstack/react-query';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { api } from '../api/client';
import { Button, Icon, Row, SonglyMark, T, type IconName } from './components';
import { colors, radius, spacing } from './theme';
import { useWideLayout } from './useWideLayout';

const SIDEBAR_WIDTH = 248;
const CONTENT_MAX_WIDTH = 760;
const UNREAD_REFRESH_MS = 60_000;

type NavItem = { href: Href; path: string; label: string; icon: IconName };

const ITEMS: NavItem[] = [
  { href: '/', path: '/', label: 'Główna', icon: 'home' },
  { href: '/music', path: '/music', label: 'Muzyka', icon: 'music-note' },
  { href: '/communities', path: '/communities', label: 'Społeczności', icon: 'groups' },
  { href: '/friends', path: '/friends', label: 'Znajomi', icon: 'people' },
  { href: '/notifications', path: '/notifications', label: 'Powiadomienia', icon: 'notifications' },
  { href: '/profile', path: '/profile', label: 'Profil', icon: 'person' },
];

/** Na dużym ekranie: stałe menu po lewej i treść w wyśrodkowanej kolumnie. Na małym nic nie zmienia. */
export function AppShell({ children }: { children: ReactNode }) {
  const wide = useWideLayout();
  const column = useRef<ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (!wide) return;
    return scrollColumnFromMargins(() => column.current as unknown as HTMLElement | null);
  }, [wide]);

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {wide ? <Sidebar /> : null}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <View ref={column} style={{ flex: 1, width: '100%', maxWidth: wide ? CONTENT_MAX_WIDTH : undefined }}>
          {children}
        </View>
      </View>
    </View>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const unread = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api.unreadNotificationCount(),
    refetchInterval: UNREAD_REFRESH_MS,
  });

  return (
    <View
      role="navigation"
      aria-label="Menu główne"
      style={{
        width: SIDEBAR_WIDTH,
        padding: spacing.lg,
        gap: spacing.xs,
        backgroundColor: colors.black,
        borderRightWidth: 1,
        borderRightColor: colors.outlineVariant,
      }}
    >
      <Row gap={10} style={{ paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xl }}>
        <SonglyMark size={32} />
        <T variant="headlineSmall">Songly</T>
      </Row>
      {ITEMS.map((item) => (
        <SidebarLink
          key={item.path}
          item={item}
          active={pathname === item.path}
          badge={item.path === '/notifications' ? (unread.data ?? 0) : 0}
        />
      ))}
      <Button icon="add" label="Napisz post" onPress={() => router.push('/new-post')} style={{ marginTop: spacing.lg }} />
    </View>
  );
}

function SidebarLink({ item, active, badge }: { item: NavItem; active: boolean; badge: number }) {
  const color = active ? colors.text : colors.textSecondary;
  return (
    <Pressable
      onPress={() => router.navigate(item.href)}
      role="link"
      aria-current={active ? 'page' : undefined}
      accessibilityLabel={badge > 0 ? `${item.label}, nieprzeczytane: ${badge}` : item.label}
      style={(state) => ({
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.lg,
        paddingHorizontal: spacing.md,
        borderRadius: radius.sm,
        backgroundColor: active || (state as { hovered?: boolean }).hovered ? colors.surfaceHigh : 'transparent',
      })}
    >
      <Icon name={item.icon} color={active ? colors.green : color} />
      <T variant="titleMedium" color={color} style={{ flex: 1 }}>
        {item.label}
      </T>
      {badge > 0 ? (
        <View style={{ minWidth: 22, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: colors.green, alignItems: 'center' }}>
          <T variant="labelLarge" color={colors.onGreen}>
            {badge > 99 ? '99+' : String(badge)}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Kółko myszy nad pustym marginesem przewija listę w kolumnie, jak na zwykłej stronie. */
function scrollColumnFromMargins(getColumn: () => HTMLElement | null): () => void {
  const onWheel = (event: WheelEvent) => {
    const column = getColumn();
    const target = event.target as Element | null;
    if (!column || event.ctrlKey || !target || column.contains(target) || !target.contains(column)) return;
    const box = column.getBoundingClientRect();
    let node = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    while (node && node !== column) {
      const overflow = getComputedStyle(node).overflowY;
      if (node.scrollHeight > node.clientHeight && (overflow === 'auto' || overflow === 'scroll')) {
        node.scrollTop += event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
        return;
      }
      node = node.parentElement;
    }
  };
  window.addEventListener('wheel', onWheel, { passive: true });
  return () => window.removeEventListener('wheel', onWheel);
}
