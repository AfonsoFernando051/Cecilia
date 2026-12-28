import { useFeatures, useMessages } from '@missa/app-core';
import { useRouter, type Href } from 'expo-router';
import {
  AudioLines,
  CalendarDays,
  Download,
  Metronome,
  Mic,
  Search,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { CopilotStep, walkthroughable } from 'react-native-copilot';
import { useTheme } from '../../theme/theme';
import { Heading, Strong } from '../../ui/text';
import { homeTourStep, type HomeTourStepName } from './home-tour-steps';

interface Shortcut {
  readonly href: Href;
  readonly label: string;
  readonly icon: LucideIcon;
  readonly available: boolean;
  /** Passo do tour que destaca este atalho. */
  readonly tourStep?: HomeTourStepName;
}

const TourPressable = walkthroughable(Pressable);
/** Está em qualquer modo; com ele medido, os outros atalhos também estão no lugar. */
const LAST_SHORTCUT = '/vocal';

export function HomeShortcuts({ onReady }: { onReady: () => void }) {
  const t = useMessages();
  const router = useRouter();
  const features = useFeatures();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const all: readonly Shortcut[] = [
    {
      href: '/calendar',
      label: t.calendar.title,
      icon: CalendarDays,
      available: features.liturgy,
      tourStep: 'calendar',
    },
    {
      href: '/songs',
      label: t.home.searchSongs,
      icon: Search,
      available: features.catalog,
      tourStep: 'library',
    },
    {
      href: '/downloads',
      label: t.navigation.downloads,
      icon: Download,
      available: features.downloads,
      tourStep: 'downloads',
    },
    // Estes não dependem de área do servidor: ficam para todos (BR27, BR50, BR55).
    {
      href: '/tuner',
      label: t.navigation.tuner,
      icon: AudioLines,
      available: true,
      tourStep: 'instrument',
    },
    { href: '/metronome', label: t.navigation.metronome, icon: Metronome, available: true },
    { href: '/vocal', label: t.warmup.title, icon: Mic, available: true, tourStep: 'vocal' },
  ];
  const shortcuts = all.filter((shortcut) => shortcut.available);

  return (
    <View testID="home-shortcuts" style={{ gap: spacing[3] }}>
      <Heading>{t.home.shortcuts}</Heading>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        {shortcuts.map(({ href, label, icon: Icon, tourStep }) => {
          const Shortcut = tourStep ? TourPressable : Pressable;
          const link = (
            <Shortcut
              key={label}
              collapsable={false}
              onLayout={href === LAST_SHORTCUT ? onReady : undefined}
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
          return tourStep ? (
            <CopilotStep key={label} {...homeTourStep(tourStep, t)}>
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
