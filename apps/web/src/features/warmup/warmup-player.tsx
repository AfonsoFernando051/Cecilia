'use client';

import {
  useMessages,
  useWarmupSession,
  type GuideCue,
  type WarmupSessionController,
} from '@missa/app-core';
import { noteOfMidi } from '@missa/chords';
import {
  VOCAL_TEMPOS,
  WIDEST_TOLERANCE,
  isWarmupRoutine,
  routineSeconds,
  stepsOf,
  voiceCheckOf,
  voiceOf,
  type VoiceRange,
  type VocalExercise,
  type WarmupRoutine,
  type WarmupStep,
} from '@missa/domain';
import { CircleCheck, Droplet, Pause, Play, SkipForward, Volume2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, ButtonLink, buttonVariants } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { VocalLink } from './vocal-link';
import { Choices } from './choices';
import { VoiceControls, VoiceNow } from './voice-feedback';
import { SpanSummary } from './span-summary';
import { EXERCISE_ICONS } from './exercise-icons';
import { useNotePlayer } from './note-player';
import { useWarmupSettings } from './use-warmup-settings';

const VOICES: readonly VoiceRange[] = ['low', 'medium', 'high'];

const clockText = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

interface PlayerProps {
  readonly id: WarmupRoutine | VocalExercise;
  /** Evento de onde a pessoa veio, para voltar a ele ao terminar. */
  readonly eventId?: string | undefined;
}

/** Uma rotina ou um exercício avulso. */
export function WarmupPlayer({ id, eventId }: PlayerProps) {
  const t = useMessages().warmup;
  return (
    <VocalSession
      steps={stepsOf(id)}
      heading={isWarmupRoutine(id) ? t.routines[id].title : null}
      done={({ total }) => <WarmupDone id={id} exercises={total} eventId={eventId} />}
    />
  );
}

interface VocalSessionProps {
  readonly steps: readonly WarmupStep[];
  /** Semitons de extensão já conquistados na trilha. */
  readonly stretch?: number;
  /** Até quantos cents de desvio a nota está no lugar, com o microfone ligado. */
  readonly tolerance?: number;
  /** A rotina ou a trilha; nulo num exercício avulso, que já dá nome ao título. */
  readonly heading: string | null;
  /** A tela do fim. */
  readonly done: (session: WarmupSessionController) => ReactNode;
}

/**
 * Os passos, um a um: o tempo corre sozinho e passa ao próximo, e o som guia cada tom na altura
 * da voz escolhida. "Ouvir" toca o exemplo antes de começar.
 */
export function VocalSession({
  steps,
  stretch = 0,
  tolerance = WIDEST_TOLERANCE,
  heading,
  done,
}: VocalSessionProps) {
  const settings = useWarmupSettings();
  const session = useWarmupSession({
    steps,
    stretch,
    tolerance,
    voice: voiceOf(settings),
    tempo: settings.tempo,
    player: useNotePlayer(),
  });
  useWakeLock(session.running);

  if (!session.step) return done(session);
  return <ExerciseStep heading={heading} session={session} step={session.step} />;
}

interface ExerciseStepProps {
  readonly heading: string | null;
  readonly session: WarmupSessionController;
  readonly step: NonNullable<WarmupSessionController['step']>;
}

function ExerciseStep({ heading, session, step }: ExerciseStepProps) {
  const t = useMessages().warmup;
  const { total, running, started } = session;
  const { exercise, position, elapsed, remaining, sung, cue } = step;
  const Icon = EXERCISE_ICONS[exercise];
  const progress = elapsed / Math.max(1, elapsed + remaining);

  return (
    <div className="mx-auto grid w-full max-w-md gap-6 text-center">
      <div className="grid gap-2">
        {heading && <p className="rubric">{heading}</p>}
        <p className="text-sm text-muted-foreground">{t.step(position, total)}</p>
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={cn(
                'h-1 flex-1 rounded-full',
                index < position ? 'bg-primary' : 'bg-border',
              )}
            />
          ))}
        </div>
      </div>
      <div className="grid justify-items-center gap-2">
        <span aria-hidden className="warmup-exercise-icon">
          <Icon size={22} strokeWidth={1.75} />
        </span>
        <h1 className="text-2xl font-extrabold">{t.exercises[exercise].title}</h1>
        <p className="max-w-sm text-muted-foreground">{t.exercises[exercise].instruction}</p>
      </div>
      <div
        className="warmup-ring"
        style={{ ['--progress' as string]: `${Math.round(progress * 100)}%` }}
      >
        <span role="timer" aria-label={t.timeLeft} className="font-mono text-4xl font-bold">
          {clockText(remaining)}
        </span>
      </div>
      {!sung && <p className="text-sm text-muted-foreground">{t.noVoice}</p>}
      {sung && (cue ? <Cue exercise={exercise} cue={cue} /> : !running && <SoundChoices />)}
      {sung && voiceCheckOf(exercise) && session.voice.available && (
        <>
          {running ? <VoiceNow voice={session.voice} /> : <VoiceControls voice={session.voice} />}
        </>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          aria-label={t.listen}
          disabled={!sung || running}
          onClick={session.listen}
        >
          <Volume2 aria-hidden size={18} strokeWidth={1.75} />
          {t.listenShort}
        </Button>
        <Button onClick={session.toggle}>
          {running ? (
            <Pause aria-hidden size={18} strokeWidth={1.75} />
          ) : (
            <Play aria-hidden size={18} strokeWidth={1.75} />
          )}
          {running ? t.pause : started ? t.resume : t.start}
        </Button>
        <Button variant="outline" onClick={session.skip}>
          {t.skip}
          <SkipForward aria-hidden size={18} strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  );
}

/** O que fazer agora, a sílaba e a nota do momento; a altura não muda, para nada pular na tela. */
function Cue({ exercise, cue }: { exercise: VocalExercise; cue: GuideCue }) {
  const messages = useMessages();
  const t = messages.warmup;
  const note = cue.note === null ? null : noteOfMidi(cue.note);
  return (
    <div className="warmup-cue" data-part={cue.part}>
      <p className="eyebrow">{t.cues[cue.part]}</p>
      <p className="text-xl font-extrabold">{t.syllables[exercise]}</p>
      <p className="min-h-6 font-semibold text-chord">
        {note && messages.tuner.spokenNote(note.pitchClass, note.octave)}
      </p>
    </div>
  );
}

/** A voz e o andamento, para escolher antes de começar ou na pausa. */
function SoundChoices() {
  const t = useMessages().warmup;
  const settings = useWarmupSettings();
  return (
    <div className="grid gap-3">
      {settings.span ? (
        <SpanSummary span={settings.span} />
      ) : (
        <>
          <Choices
            label={t.voice}
            options={VOICES}
            nameOf={(voice) => t.voices[voice]}
            chosen={settings.voice}
            onChoose={(voice) => settings.change({ voice })}
          />
          <p className="text-sm font-semibold text-chord">{t.voiceStarts[settings.voice]}</p>
        </>
      )}
      <Choices
        label={t.tempo}
        options={VOCAL_TEMPOS}
        nameOf={(tempo) => t.tempos[tempo]}
        chosen={settings.tempo}
        onChoose={(tempo) => settings.change({ tempo })}
      />
      <p className="text-sm text-muted-foreground">{t.guideHint}</p>
    </div>
  );
}

function WarmupDone({
  id,
  exercises,
  eventId,
}: {
  id: WarmupRoutine | VocalExercise;
  exercises: number;
  eventId?: string | undefined;
}) {
  const t = useMessages().warmup;
  const coolDown = id === 'cool-down';
  const title = coolDown
    ? t.coolDownDoneTitle
    : isWarmupRoutine(id)
      ? t.doneTitle
      : t.exerciseDoneTitle;
  return (
    <div className="mx-auto grid w-full max-w-md justify-items-center gap-5 text-center">
      <CircleCheck aria-hidden size={72} strokeWidth={1.5} className="text-success" />
      <p className="eyebrow text-success">
        {t.doneSummary(Math.round(routineSeconds(id) / 60), exercises)}
      </p>
      <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      <div aria-hidden className="staff" />
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Droplet aria-hidden size={18} strokeWidth={1.75} className="text-primary" />
        {coolDown ? t.coolDownDoneTip : t.doneTip}
      </p>
      <div className="grid w-full gap-2">
        {eventId && <ButtonLink href={`/events/${eventId}`}>{t.openEvent}</ButtonLink>}
        <VocalLink className={buttonVariants({ variant: eventId ? 'outline' : 'default' })}>
          {t.moreExercises}
        </VocalLink>
      </div>
    </div>
  );
}
