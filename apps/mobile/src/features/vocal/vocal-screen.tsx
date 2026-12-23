import { useMessages } from '@missa/app-core';
import {
  NEW_TRACK,
  VOCAL_TRACKS,
  WARMUP_EXERCISES,
  levelsOf,
  routineSeconds,
  type WarmupRoutine,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { Play, Ruler } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Screen } from '../../ui/screen';
import { SwitchRow } from '../../ui/switch-row';
import { Heading, Muted, Strong } from '../../ui/text';
import { EXERCISE_ICONS, TRACK_ICONS } from './exercise-icons';
import { useSpanText } from './span-summary';
import { useVocalSettings } from './vocal-settings';

const ROUTINES: readonly WarmupRoutine[] = ['before-event', 'quick', 'full', 'cool-down'];

/**
 * Treino vocal (BR50): o aquecimento em rotinas, as trilhas para evoluir, os exercícios avulsos para quando a pessoa
 * estiver à toa e a sugestão antes dos eventos. Fica no Início, em "Ferramentas", sem aba própria.
 */
export function VocalScreen() {
  const t = useMessages().warmup;
  const router = useRouter();
  const settings = useVocalSettings();
  const spanText = useSpanText(settings.span);
  const { colors, spacing, radius, touchTarget } = useTheme();
  const card = (pressed: boolean) => ({
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xxl,
    backgroundColor: pressed ? colors.accent : colors.card,
  });

  return (
    <Screen title={t.title} eyebrow={t.eyebrow} back>
      <Muted>{t.intro}</Muted>
      <View testID="vocal-routines" style={{ gap: spacing[2] }}>
        <Heading>{t.routinesTitle}</Heading>
        {ROUTINES.map((routine) => {
          const minutes = t.minutes(routineSeconds(routine) / 60);
          return (
            <Pressable
              key={routine}
              accessibilityRole="link"
              accessibilityLabel={`${t.routines[routine].title}, ${minutes}`}
              onPress={() => router.push(`/vocal/${routine}`)}
              style={({ pressed }) => ({
                ...card(pressed),
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing[3],
                minHeight: touchTarget,
                padding: spacing[3],
              })}
            >
              <View
                style={{
                  width: 56,
                  height: 52,
                  borderRadius: radius.lg,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.secondary,
                }}
              >
                <Strong style={{ color: colors.chord, fontSize: 14 }}>{minutes}</Strong>
              </View>
              <View style={{ flex: 1 }}>
                <Strong>{t.routines[routine].title}</Strong>
                <Muted>{t.routines[routine].text}</Muted>
              </View>
              <Play size={18} strokeWidth={1.75} color={colors.primary} />
            </Pressable>
          );
        })}
      </View>
      <View testID="vocal-tracks" style={{ gap: spacing[2] }}>
        <Heading>{t.tracksTitle}</Heading>
        <Muted>{t.tracksIntro}</Muted>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${t.span.title}, ${spanText ?? t.span.cardEmpty}`}
          onPress={() => router.push('/vocal/span')}
          style={({ pressed }) => ({
            ...card(pressed),
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing[3],
            minHeight: touchTarget,
            padding: spacing[3],
          })}
        >
          <Ruler size={22} strokeWidth={1.75} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Strong>{t.span.title}</Strong>
            <Muted>{spanText ?? t.span.cardEmpty}</Muted>
          </View>
        </Pressable>
        {VOCAL_TRACKS.map((track) => {
          const Icon = TRACK_ICONS[track];
          const { level } = settings.progress[track] ?? NEW_TRACK;
          const levelText = t.track.levelOf(level + 1, levelsOf(track).length);
          return (
            <Pressable
              key={track}
              accessibilityRole="link"
              accessibilityLabel={`${t.tracks[track].title}, ${levelText}`}
              accessibilityHint={t.tracks[track].text}
              onPress={() => router.push(`/vocal/${track}`)}
              style={({ pressed }) => ({
                ...card(pressed),
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing[3],
                minHeight: touchTarget,
                padding: spacing[3],
              })}
            >
              <Icon size={22} strokeWidth={1.75} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Strong>{t.tracks[track].title}</Strong>
                <Muted>{t.tracks[track].text}</Muted>
              </View>
              <Strong style={{ color: colors.chord, fontSize: 13 }}>{levelText}</Strong>
            </Pressable>
          );
        })}
      </View>
      <View testID="vocal-exercises" style={{ gap: spacing[2] }}>
        <Heading>{t.exercisesTitle}</Heading>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
          {WARMUP_EXERCISES.map((exercise) => {
            const Icon = EXERCISE_ICONS[exercise];
            return (
              <Pressable
                key={exercise}
                accessibilityRole="link"
                accessibilityLabel={t.exercises[exercise].title}
                accessibilityHint={t.exercises[exercise].short}
                onPress={() => router.push(`/vocal/${exercise}`)}
                style={({ pressed }) => ({
                  ...card(pressed),
                  flexGrow: 1,
                  flexBasis: '40%',
                  gap: spacing[2],
                  padding: spacing[3],
                })}
              >
                <Icon size={20} strokeWidth={1.75} color={colors.primary} />
                <Strong>{t.exercises[exercise].title}</Strong>
                <Muted style={{ fontSize: 13 }}>{t.exercises[exercise].short}</Muted>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={{ gap: spacing[1] }}>
        <SwitchRow
          label={t.suggestToggle}
          value={settings.suggest}
          onChange={(suggest) => settings.change({ suggest })}
        />
        <Muted>{t.suggestToggleNote}</Muted>
      </View>
    </Screen>
  );
}
