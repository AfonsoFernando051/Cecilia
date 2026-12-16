import { useFeatures, useMessages } from '@missa/app-core';
import { useRouter, type Href } from 'expo-router';
import { AudioLines, CalendarDays, Download, Search, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Heading, Strong } from '../../ui/text';

export function HomeShortcuts() {
  const t = useMessages();
  const router = useRouter();
  const features = useFeatures();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const shortcuts: ReadonlyArray<{
    href: Href;
    label: string;
    icon: LucideIcon;
    available: boolean;
  }> = [
    { href: '/calendar', label: t.calendar.title, icon: CalendarDays, available: features.liturgy },
    { href: '/songs', label: t.home.searchSongs, icon: Search, available: features.catalog },
    {
      href: '/downloads',
      label: t.navigation.downloads,
      icon: Download,
      available: features.downloads,
    },
    // O afinador não depende de área do servidor: fica para todos (BR27, ADR-033).
    { href: '/tuner', label: t.navigation.tuner, icon: AudioLines, available: true },
  ].filter((shortcut) => shortcut.available);

  return (
    <View testID="home-shortcuts" style={{ gap: spacing[3] }}>
      <Heading>{t.home.shortcuts}</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <Pressable
            key={label}
            accessibilityRole="link"
            accessibilityLabel={label}
            onPress={() => router.push(href)}
            style={({ pressed }) => ({
              flexGrow: 1,
              flexBasis: '40%',
              gap: spacing[2],
              minHeight: touchTarget * 2,
              padding: spacing[3],
              borderWidth: 1,
              borderColor: colors.border,
              borderRadius: radius.xxl,
              backgroundColor: pressed ? colors.accent : colors.card,
            })}
          >
            <Icon size={20} strokeWidth={1.75} color={colors.primary} />
            <Strong style={{ fontSize: 14 }}>{label}</Strong>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
