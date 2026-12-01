import { Tabs } from 'expo-router';
import { Church, CircleUser, House, ListMusic, Music, type LucideIcon } from 'lucide-react-native';
import { fonts, useTheme } from '../../theme/theme';

const TABS: ReadonlyArray<{ name: string; title: string; icon: LucideIcon }> = [
  { name: 'index', title: 'Início', icon: House },
  { name: 'events', title: 'Eventos', icon: ListMusic },
  { name: 'songs', title: 'Biblioteca', icon: Music },
  { name: 'ministry', title: 'Ministério', icon: Church },
  { name: 'profile', title: 'Perfil', icon: CircleUser },
];

export default function TabsLayout() {
  const { colors } = useTheme();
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
      {TABS.map(({ name, title, icon: Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => <Icon size={20} strokeWidth={1.75} color={String(color)} />,
          }}
        />
      ))}
    </Tabs>
  );
}
