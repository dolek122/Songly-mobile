import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { readableOn } from '../../../lib/coverColors';
import { tabBarStyle } from '../../../ui/tabBar';
import { colors, fonts } from '../../../ui/theme';
import { useWideLayout } from '../../../ui/useWideLayout';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

const icon = (filled: IconName, outlined: IconName) => {
  const TabIcon = ({ focused, color }: { focused: boolean; color: ColorValue }) => (
    <View
      style={{
        width: 44,
        height: 28,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? color : 'transparent',
      }}
    >
      <MaterialIcons name={focused ? filled : outlined} color={focused ? readableOn(color as string) : (color as string)} size={22} />
    </View>
  );
  return TabIcon;
};

export default function TabsLayout() {
  const wide = useWideLayout();
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        tabBarStyle: tabBarStyle(insets.bottom, colors.background, colors.outlineVariant, wide),
        tabBarHideOnKeyboard: true,
        sceneStyle: { backgroundColor: 'transparent' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Główna', tabBarIcon: icon('home', 'home') }} />
      <Tabs.Screen name="music" options={{ title: 'Muzyka', tabBarIcon: icon('music-note', 'music-note') }} />
      <Tabs.Screen name="communities" options={{ title: 'Społeczności', tabBarIcon: icon('groups', 'groups') }} />
      <Tabs.Screen name="friends" options={{ title: 'Znajomi', tabBarIcon: icon('people', 'people-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profil', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
