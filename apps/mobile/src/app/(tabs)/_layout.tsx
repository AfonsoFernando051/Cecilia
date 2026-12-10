import { useFeatures, useIsAdmin, useMessages } from '@missa/app-core';
import { Tabs } from 'expo-router';
import { allTabs, visibleTabs } from '../../navigation/tabs';
import { fonts, useTheme } from '../../theme/theme';

export default function TabsLayout() {
  const t = useMessages();
  const { colors } = useTheme();
  const shown = new Set(visibleTabs(useFeatures(), useIsAdmin()).map((tab) => tab.name));
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 11 },
      }}
    >
      {allTabs.map(({ name, title, icon: Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: title(t),
            // `href: null` tira a aba da barra sem remover a rota.
            ...(shown.has(name) ? {} : { href: null }),
            tabBarIcon: ({ color }) => <Icon size={20} strokeWidth={1.75} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
