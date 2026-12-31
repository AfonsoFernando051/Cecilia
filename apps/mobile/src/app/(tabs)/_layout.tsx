import { useFeatures, useMessages } from '@missa/app-core';
import { Tabs } from 'expo-router';
import { TabLabel } from '../../navigation/tab-label';
import { allTabs, visibleTabs } from '../../navigation/tabs';
import { useTheme } from '../../theme/theme';

export default function TabsLayout() {
  const t = useMessages();
  const { colors } = useTheme();
  const shown = new Set(visibleTabs(useFeatures()).map((tab) => tab.name));
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabel: TabLabel,
        // A margem lateral da aba tira espaço do nome.
        tabBarItemStyle: { paddingHorizontal: 0 },
      }}
    >
      {allTabs.map(({ name, title, icon: Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: title(t),
            // `href: null` tira a aba da barra, e o roteador leva ao Início quem pedir a rota.
            ...(shown.has(name) ? {} : { href: null }),
            tabBarIcon: ({ color }) => <Icon size={20} strokeWidth={1.75} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
