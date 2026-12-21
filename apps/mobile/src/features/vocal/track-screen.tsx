import { useMessages, useTrackFeedback, type VoiceTotals } from '@missa/app-core';
import {
  NEW_TRACK,
  SESSIONS_PER_LEVEL,
  chooseLevel,
  levelOf,
  levelsOf,
  selectableLevels,
  trackSeconds,
  type SessionFeeling,
  type TrackProgress,
  type VocalTrack,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { CircleCheck, Play } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { Heading, Muted, Strong, Title } from '../../ui/text';
import { Choices } from './choices';
import { EXERCISE_ICONS } from './exercise-icons';
import { VocalSession } from './vocal-player';
import { useVocalSettings } from './vocal-settings';

const FEELINGS: readonly SessionFeeling[] = ['comfortable', 'hard', 'discomfort'];

/** Uma trilha para evoluir a voz: o nível e os exercícios; depois, o treino e a pergunta do fim. */
export function TrackScreen({ track }: { readonly track: VocalTrack }) {
  const t = useMessages().warmup;
  const settings = useVocalSettings();
  /** O nível em treino: fica o mesmo até o fim, mesmo que a resposta mude o próximo. */
  const [training, setTraining] = useState<number | null>(null);
  const progress = settings.progress[track] ?? NEW_TRACK;

  if (training === null) {
    return (
      <TrackIntro
        track={track}
        progress={progress}
        onChoose={(level) =>
          settings.change({
            progress: { ...settings.progress, [track]: chooseLevel(track, progress, level) },
          })
        }
        onTrain={() => setTraining(progress.level)}
      />
    );
  }
  const { steps, stretch, tolerance } = levelOf(track, training);
  return (
    <VocalSession
      steps={steps}
      stretch={stretch}
      tolerance={tolerance}
      heading={`${t.tracks[track].title} · ${t.track.levelOf(training + 1, levelsOf(track).length)}`}
      done={({ practiced, voice }) => (
        <TrackDone
          track={track}
          practiced={practiced}
          total={trackSeconds(track, training)}
          heard={voice.totals}
        />
      )}
    />
  );
}

interface TrackIntroProps {
  readonly track: VocalTrack;
  readonly progress: TrackProgress;
  readonly onChoose: (level: number) => void;
  readonly onTrain: () => void;
}

function TrackIntro({ track, progress, onChoose, onTrain }: TrackIntroProps) {
  const t = useMessages().warmup;
  const router = useRouter();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const { steps } = levelOf(track, progress.level);
  const minutes = t.minutes(Math.round(trackSeconds(track, progress.level) / 60));

  return (
    <Screen title={t.tracks[track].title} eyebrow={t.tracksTitle} back>
      <Muted>{t.tracks[track].goal}</Muted>
      <View style={{ gap: spacing[2] }}>
        <Choices
          label={t.track.level}
          options={selectableLevels(track, progress).map(String)}
          nameOf={(level) => t.track.levelName(Number(level) + 1)}
          chosen={String(progress.level)}
          onChoose={(level) => onChoose(Number(level))}
        />
        <Strong style={{ color: colors.chord, fontSize: 14 }}>
          {t.track.progress(progress.comfortable, SESSIONS_PER_LEVEL)}
        </Strong>
        {track === 'range' && progress.level < levelsOf(track).length - 1 && (
          <Muted>{t.track.rangeHint}</Muted>
        )}
      </View>
      <View testID="track-exercises" style={{ gap: spacing[2] }}>
        <Heading>{t.track.exercises}</Heading>
        {steps.map(({ exercise }) => {
          const Icon = EXERCISE_ICONS[exercise];
          return (
            <Pressable
              key={exercise}
              accessibilityRole="link"
              accessibilityLabel={t.exercises[exercise].title}
              accessibilityHint={t.exercises[exercise].short}
              onPress={() => router.push(`/vocal/${exercise}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing[3],
                minHeight: touchTarget,
                padding: spacing[3],
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.xxl,
                backgroundColor: pressed ? colors.accent : colors.card,
              })}
            >
              <Icon size={20} strokeWidth={1.75} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Strong>{t.exercises[exercise].title}</Strong>
                <Muted>{t.exercises[exercise].short}</Muted>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: spacing[2] }}>
        <Button label={t.track.train(minutes)} icon={Play} onPress={onTrain} />
        <Muted>{t.track.warmFirst}</Muted>
      </View>
    </Screen>
  );
}

interface TrackDoneProps {
  readonly track: VocalTrack;
  readonly practiced: number;
  readonly total: number;
  /** As notas ouvidas pelo microfone; nenhuma sem ele. */
  readonly heard: VoiceTotals;
}

/** O fim do treino: a pessoa diz como a voz ficou, e o nível se ajusta. */
function TrackDone({ track, practiced, total, heard }: TrackDoneProps) {
  const { track: t, ear } = useMessages().warmup;
  const router = useRouter();
  const settings = useVocalSettings();
  const { colors, spacing } = useTheme();
  const { outcome, answer } = useTrackFeedback({
    track,
    progress: settings.progress,
    practiced,
    total,
    save: (progress) => settings.change({ progress }),
  });

  return (
    <View style={{ alignItems: 'center', gap: spacing[4] }}>
      <CircleCheck size={72} strokeWidth={1.5} color={colors.success} />
      <Title>{t.doneTitle}</Title>
      {heard.heard > 0 && (
        <Strong style={{ color: colors.chord }}>{ear.notes(heard.inPlace, heard.heard)}</Strong>
      )}
      <View accessibilityLiveRegion="polite">
        {outcome ? (
          <Muted style={{ textAlign: 'center' }}>{t.outcomes[outcome]}</Muted>
        ) : (
          <Strong style={{ textAlign: 'center' }}>{t.question}</Strong>
        )}
      </View>
      <View style={{ alignSelf: 'stretch', gap: spacing[2] }}>
        {!outcome &&
          FEELINGS.map((feeling) => (
            <Button
              key={feeling}
              label={t.feelings[feeling]}
              variant="outline"
              onPress={() => answer(feeling)}
            />
          ))}
        <Button
          label={t.back}
          variant={outcome ? 'primary' : 'ghost'}
          onPress={() => router.replace('/vocal')}
        />
      </View>
    </View>
  );
}
