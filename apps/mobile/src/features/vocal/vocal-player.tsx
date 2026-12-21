import {
  useMessages,
  useWarmupSession,
  type GuideCue,
  type WarmupSessionController,
} from '@missa/app-core';
import { noteOfMidi } from '@missa/chords';
import {
  VOCAL_TEMPOS,
  isWarmupRoutine,
  routineSeconds,
  type VoiceRange,
  type WarmupExercise,
  type WarmupRoutine,
} from '@missa/domain';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { CircleCheck, Pause, Play, SkipForward, Volume2 } from 'lucide-react-native';
import { View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { Body, Muted, Strong, Title } from '../../ui/text';
import { EXERCISE_ICONS } from './exercise-icons';
import { useNotePlayer } from './note-player';
import { useVocalSettings } from './vocal-settings';

const VOICES: readonly VoiceRange[] = ['low', 'medium', 'high'];

const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

interface PlayerProps {
  readonly id: WarmupRoutine | WarmupExercise;
  /** Evento de onde a pessoa veio, para voltar a ele ao terminar. */
  readonly eventId?: string | undefined;
}

/** A tela fica acesa só enquanto o tempo corre: quem canta não toca nela. */
function KeepAwake() {
  useKeepAwake();
  return null;
}

/** Uma rotina ou um exercício, passo a passo: o tempo corre sozinho e passa ao próximo. */
export function VocalPlayer({ id, eventId }: PlayerProps) {
  const t = useMessages().warmup;
  const { voice, tempo } = useVocalSettings();
  const session = useWarmupSession({ id, voice, tempo, player: useNotePlayer() });

  return (
    <Screen title={t.title} eyebrow={isWarmupRoutine(id) ? t.routines[id].title : t.eyebrow} back>
      {session.running && <KeepAwake />}
      {session.step ? (
        <ExerciseStep session={session} step={session.step} />
      ) : (
        <VocalDone id={id} exercises={session.total} eventId={eventId} />
      )}
    </Screen>
  );
}

interface ExerciseStepProps {
  readonly session: WarmupSessionController;
  readonly step: NonNullable<WarmupSessionController['step']>;
}

function ExerciseStep({ session, step }: ExerciseStepProps) {
  const t = useMessages().warmup;
  const { total, running, started } = session;
  const { exercise, position, remaining, sung, cue } = step;
  const { colors, spacing, radius } = useTheme();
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
          {Array.from({ length: total }, (_, index) => (
            <View
              key={index}
              style={{
                flex: 1,
                height: 4,
                borderRadius: 2,
                backgroundColor: index < position ? colors.primary : colors.border,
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
          accessibilityLabel={`${t.timeLeft}: ${clockText(remaining)}`}
          style={{ fontSize: 40, fontFamily: fonts.monoBold }}
        >
          {clockText(remaining)}
        </Strong>
      </View>
      {!sung && <Muted style={{ textAlign: 'center' }}>{t.noVoice}</Muted>}
      {sung && (cue ? <Cue exercise={exercise} cue={cue} /> : !running && <SoundChoices />)}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
        <Button
          label={t.listenShort}
          accessibilityLabel={t.listen}
          icon={Volume2}
          variant="outline"
          disabled={!sung || running}
          onPress={session.listen}
        />
        <Button
          label={running ? t.pause : started ? t.resume : t.start}
          icon={running ? Pause : Play}
          onPress={session.toggle}
        />
        <Button label={t.skip} icon={SkipForward} variant="outline" onPress={session.skip} />
      </View>
    </View>
  );
}

/** Altura fixa do aviso: a nota some no acorde e no respiro, e nada deve pular na tela. */
const CUE_MIN_HEIGHT = 132;

/** O que fazer agora, a sílaba e a nota do momento. */
function Cue({ exercise, cue }: { exercise: WarmupExercise; cue: GuideCue }) {
  const messages = useMessages();
  const t = messages.warmup;
  const { colors, spacing, radius } = useTheme();
  const note = cue.note === null ? null : noteOfMidi(cue.note);
  return (
    <View
      style={{
        minHeight: CUE_MIN_HEIGHT,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing[1],
        padding: spacing[3],
        borderWidth: 2,
        borderRadius: radius.lg,
        borderColor: cue.part === 'sing' ? colors.primary : colors.border,
      }}
    >
      <Muted>{t.cues[cue.part]}</Muted>
      <Strong style={{ fontSize: 20, textAlign: 'center' }}>{t.syllables[exercise]}</Strong>
      {note && (
        <Strong style={{ color: colors.chord }}>
          {messages.tuner.spokenNote(note.pitchClass, note.octave)}
        </Strong>
      )}
    </View>
  );
}

/** A voz e o andamento, para escolher antes de começar ou na pausa. */
function SoundChoices() {
  const t = useMessages().warmup;
  const { colors, spacing } = useTheme();
  const settings = useVocalSettings();
  return (
    <View style={{ gap: spacing[2] }}>
      <Choices
        label={t.voice}
        options={VOICES}
        nameOf={(voice) => t.voices[voice]}
        chosen={settings.voice}
        onChoose={(voice) => settings.change({ voice })}
      />
      <Strong style={{ color: colors.chord, fontSize: 14, textAlign: 'center' }}>
        {t.voiceStarts[settings.voice]}
      </Strong>
      <Choices
        label={t.tempo}
        options={VOCAL_TEMPOS}
        nameOf={(tempo) => t.tempos[tempo]}
        chosen={settings.tempo}
        onChoose={(tempo) => settings.change({ tempo })}
      />
      <Muted style={{ textAlign: 'center' }}>{t.guideHint}</Muted>
    </View>
  );
}

interface ChoicesProps<T extends string> {
  readonly label: string;
  readonly options: readonly T[];
  readonly nameOf: (option: T) => string;
  readonly chosen: T;
  readonly onChoose: (option: T) => void;
}

function Choices<T extends string>({ label, options, nameOf, chosen, onChoose }: ChoicesProps<T>) {
  const { spacing } = useTheme();
  return (
    <>
      <Strong style={{ fontSize: 14 }}>{label}</Strong>
      <View style={{ flexDirection: 'row', gap: spacing[2] }}>
        {options.map((option) => (
          <View key={option} style={{ flex: 1 }}>
            <Button
              label={nameOf(option)}
              variant="outline"
              selected={chosen === option}
              onPress={() => onChoose(option)}
            />
          </View>
        ))}
      </View>
    </>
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
