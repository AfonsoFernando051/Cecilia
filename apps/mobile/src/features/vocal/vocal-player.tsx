import { useMessages } from '@missa/app-core';
import {
  exerciseNotes,
  isWarmupRoutine,
  routineSeconds,
  stepsOf,
  type VoiceRange,
  type WarmupExercise,
  type WarmupRoutine,
} from '@missa/domain';
import { useRouter } from 'expo-router';
import { CircleCheck, Pause, Play, SkipForward, Volume2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { Body, Muted, Strong, Title } from '../../ui/text';
import { EXERCISE_ICONS } from './exercise-icons';
import { useNotePlayer } from './note-player';
import { useVocalSettings } from './vocal-settings';

const VOICES: readonly VoiceRange[] = ['low', 'medium', 'high'];
/** Quanto dura cada nota de referência, em segundos. */
const NOTE_SECONDS = 0.6;
/** Cada exercício cantado repete o padrão subindo meio tom; o tempo decide a repetição. */
const SECONDS_PER_REPETITION = 15;

const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

interface PlayerProps {
  readonly id: WarmupRoutine | WarmupExercise;
  /** Evento de onde a pessoa veio, para voltar a ele ao terminar. */
  readonly eventId?: string | undefined;
}

/** Uma rotina ou um exercício, passo a passo: o tempo corre sozinho e passa ao próximo. */
export function VocalPlayer({ id, eventId }: PlayerProps) {
  const t = useMessages().warmup;
  const steps = stepsOf(id);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(steps[0]?.seconds ?? 0);
  // O tempo só corre quando a pessoa começa: ela lê o exercício e se prepara antes.
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const done = index >= steps.length;

  useEffect(() => {
    if (!running || done) return;
    const timer = setInterval(() => setRemaining((seconds) => seconds - 1), 1000);
    return () => clearInterval(timer);
  }, [running, done]);

  const goTo = (next: number) => {
    setIndex(next);
    setRemaining(steps[next]?.seconds ?? 0);
  };

  useEffect(() => {
    if (!done && remaining <= 0) goTo(index + 1);
  });

  const current = steps[index];
  return (
    <Screen title={t.title} eyebrow={isWarmupRoutine(id) ? t.routines[id].title : t.eyebrow} back>
      {done || !current ? (
        <VocalDone id={id} exercises={steps.length} eventId={eventId} />
      ) : (
        <ExerciseStep
          exercise={current.exercise}
          position={index + 1}
          total={steps.length}
          remaining={remaining}
          elapsed={current.seconds - remaining}
          running={running}
          started={started}
          onToggle={() => {
            setStarted(true);
            setRunning((value) => !value);
          }}
          onSkip={() => goTo(index + 1)}
        />
      )}
    </Screen>
  );
}

interface ExerciseStepProps {
  readonly exercise: WarmupExercise;
  readonly position: number;
  readonly total: number;
  readonly remaining: number;
  readonly elapsed: number;
  readonly running: boolean;
  readonly started: boolean;
  readonly onToggle: () => void;
  readonly onSkip: () => void;
}

function ExerciseStep(props: ExerciseStepProps) {
  const t = useMessages().warmup;
  const { exercise, position, total, remaining, elapsed, running, started } = props;
  const { colors, spacing, radius } = useTheme();
  const settings = useVocalSettings();
  const player = useNotePlayer();
  const repetition = Math.floor(elapsed / SECONDS_PER_REPETITION);
  const notes = exerciseNotes(exercise, settings.voice, repetition);
  const Icon = EXERCISE_ICONS[exercise];

  return (
    <View style={{ gap: spacing[5], alignItems: 'stretch' }}>
      <View style={{ gap: spacing[2] }}>
        <Muted style={{ textAlign: 'center' }}>{t.step(position, total)}</Muted>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: 4 }}
        >
          {Array.from({ length: total }, (_, step) => (
            <View
              key={step}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor: step < position ? colors.primary : colors.border,
              }}
            />
          ))}
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: spacing[2] }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 44,
            height: 44,
            borderRadius: radius.lg,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.secondary,
          }}
        >
          <Icon size={22} strokeWidth={1.75} color={colors.primary} />
        </View>
        <Title style={{ textAlign: 'center' }}>{t.exercises[exercise].title}</Title>
        <Body style={{ textAlign: 'center', color: colors.mutedForeground }}>
          {t.exercises[exercise].instruction}
        </Body>
      </View>
      <View
        style={{
          alignSelf: 'center',
          width: 168,
          height: 168,
          borderRadius: 84,
          borderWidth: 8,
          borderColor: running ? colors.primary : colors.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Strong
          testID="vocal-timer"
          accessibilityLabel={`${t.timeLeft}: ${clockText(Math.max(0, remaining))}`}
          style={{ fontSize: 40, fontFamily: fonts.monoBold }}
        >
          {clockText(Math.max(0, remaining))}
        </Strong>
      </View>
      {notes.length === 0 ? (
        <Muted style={{ textAlign: 'center' }}>{t.noVoice}</Muted>
      ) : (
        <View style={{ gap: spacing[2] }}>
          <Strong style={{ fontSize: 14 }}>{t.voice}</Strong>
          <View style={{ flexDirection: 'row', gap: spacing[2] }}>
            {VOICES.map((voice) => (
              <View key={voice} style={{ flex: 1 }}>
                <Button
                  label={t.voices[voice]}
                  variant="outline"
                  selected={settings.voice === voice}
                  onPress={() => settings.change({ voice })}
                />
              </View>
            ))}
          </View>
          <Strong style={{ color: colors.chord, fontSize: 14, textAlign: 'center' }}>
            {t.voiceStarts[settings.voice]}
          </Strong>
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        <Button
          label={t.listenShort}
          accessibilityLabel={t.listen}
          icon={Volume2}
          variant="outline"
          disabled={notes.length === 0}
          onPress={() => player.play(notes, NOTE_SECONDS)}
        />
        <Button
          label={running ? t.pause : started ? t.resume : t.start}
          icon={running ? Pause : Play}
          onPress={props.onToggle}
        />
        <Button label={t.skip} icon={SkipForward} variant="outline" onPress={props.onSkip} />
      </View>
    </View>
  );
}

function VocalDone({
  id,
  exercises,
  eventId,
}: {
  id: WarmupRoutine | WarmupExercise;
  exercises: number;
  eventId?: string | undefined;
}) {
  const t = useMessages().warmup;
  const router = useRouter();
  const { colors, spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: spacing[4] }}>
      <CircleCheck size={72} strokeWidth={1.5} color={colors.success} />
      <Strong style={{ color: colors.success, letterSpacing: 1 }}>
        {t.doneSummary(Math.round(routineSeconds(id) / 60), exercises)}
      </Strong>
      <Title>{t.doneTitle}</Title>
      <Muted style={{ textAlign: 'center' }}>{t.doneTip}</Muted>
      <View style={{ alignSelf: 'stretch', gap: spacing[2] }}>
        {eventId && (
          <Button label={t.openEvent} onPress={() => router.replace(`/events/${eventId}`)} />
        )}
        <Button
          label={t.moreExercises}
          variant={eventId ? 'outline' : 'primary'}
          onPress={() => router.replace('/vocal')}
        />
      </View>
    </View>
  );
}
