import { useFeatures, useMessages } from '@missa/app-core';
import { useRouter, type Href } from 'expo-router';
import {
  AudioLines,
  CalendarDays,
  Download,
  Mic,
  Search,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { CopilotStep, walkthroughable } from 'react-native-copilot';
import { useTheme } from '../../theme/theme';
import { Heading, Muted, Strong } from '../../ui/text';

const TourPressable = walkthroughable(Pressable);

export function HomeShortcuts({ onSearchLayout }: { onSearchLayout: () => void }) {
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
  ].filter((shortcut) => shortcut.available);

  return (
    <View testID="home-shortcuts" style={{ gap: spacing[3] }}>
      <Heading>{t.home.shortcuts}</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {shortcuts.map(({ href, label, icon: Icon }) => {
          const isSearch = href === '/songs';
          const Shortcut = isSearch ? TourPressable : Pressable;
          const link = (
            <Shortcut
              key={label}
              collapsable={false}
              onLayout={isSearch ? onSearchLayout : undefined}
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
            </Shortcut>
          );
          return isSearch ? (
            <CopilotStep key={label} name="search" order={2} text={t.homeTour.search}>
              {link}
            </CopilotStep>
          ) : (
            link
          );
        })}
      </View>
    </View>
  );
}

/**
 * As ferramentas do aparelho, sem aba própria (BR50): o Treino vocal e o afinador. Nenhuma
 * depende de área do servidor, então ficam para todos (BR27, ADR-033).
 */
export function HomeTools() {
  const t = useMessages();
  const router = useRouter();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const tools: ReadonlyArray<{ href: Href; label: string; detail: string; icon: LucideIcon }> = [
    { href: '/vocal', label: t.warmup.title, detail: t.home.vocalDetail, icon: Mic },
    { href: '/tuner', label: t.navigation.tuner, detail: t.home.tunerDetail, icon: AudioLines },
  ];
  return (
    <View testID="home-tools" style={{ gap: spacing[3] }}>
      <Heading>{t.home.tools}</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {tools.map(({ href, label, detail, icon: Icon }) => (
          <Pressable
            key={label}
            accessibilityRole="link"
            accessibilityLabel={label}
            accessibilityHint={detail}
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
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: radius.lg,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.secondary,
              }}
            >
              <Icon size={22} strokeWidth={1.75} color={colors.primary} />
            </View>
            <Strong style={{ fontSize: 15 }}>{label}</Strong>
            <Muted style={{ fontSize: 13 }}>{detail}</Muted>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
