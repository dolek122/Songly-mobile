import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { colors } from '../../../ui/theme';

type IconName = ComponentProps<typeof MaterialIcons>['name'];

const icon = (filled: IconName, outlined: IconName) => {
  const TabIcon = ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) => (
    <MaterialIcons name={focused ? filled : outlined} color={color as string} size={size} />
  );
  return TabIcon;
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.black, borderTopColor: colors.outlineVariant },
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
