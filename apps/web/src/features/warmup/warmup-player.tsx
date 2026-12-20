'use client';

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
import { CircleCheck, Droplet, Pause, Play, SkipForward, Volume2 } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { Button, ButtonLink } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { useNotePlayer } from './note-player';
import { EXERCISE_ICONS } from './warmup-screen';
import { useWarmupSettings } from './use-warmup-settings';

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

/**
 * Uma rotina ou um exercício, passo a passo: o tempo corre sozinho e passa ao próximo; "Ouvir"
 * toca as notas na altura da voz escolhida.
 */
export function WarmupPlayer({ id, eventId }: PlayerProps) {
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

  if (done) return <WarmupDone id={id} exercises={steps.length} eventId={eventId} />;
  const current = steps[index];
  if (!current) return null;

  return (
    <ExerciseStep
      routine={isWarmupRoutine(id) ? id : null}
      started={started}
      exercise={current.exercise}
      position={index + 1}
      total={steps.length}
      remaining={remaining}
      elapsed={current.seconds - remaining}
      running={running}
      onToggle={() => {
        setStarted(true);
        setRunning((value) => !value);
      }}
      onSkip={() => goTo(index + 1)}
    />
  );
}

interface ExerciseStepProps {
  /** A rotina em andamento; nula num exercício avulso, que já dá nome ao título. */
  readonly routine: WarmupRoutine | null;
  readonly started: boolean;
  readonly exercise: WarmupExercise;
  readonly position: number;
  readonly total: number;
  readonly remaining: number;
  readonly elapsed: number;
  readonly running: boolean;
  readonly onToggle: () => void;
  readonly onSkip: () => void;
}

function ExerciseStep(props: ExerciseStepProps) {
  const t = useMessages().warmup;
  const { routine, started, exercise, position, total, remaining, elapsed, running } = props;
  const settings = useWarmupSettings();
  const player = useNotePlayer();
  const voiceGroup = useId();
  const repetition = Math.floor(elapsed / SECONDS_PER_REPETITION);
  const notes = exerciseNotes(exercise, settings.voice, repetition);
  const Icon = EXERCISE_ICONS[exercise];
  const progress = elapsed / Math.max(1, elapsed + remaining);

  return (
    <div className="mx-auto grid w-full max-w-md gap-6 text-center">
      <div className="grid gap-2">
        {routine && <p className="rubric">{t.routines[routine].title}</p>}
        <p className="text-sm text-muted-foreground">{t.step(position, total)}</p>
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: total }, (_, step) => (
            <span
              key={step}
              className={cn(
                'h-1 flex-1 rounded-full',
                step < position ? 'bg-primary' : 'bg-border',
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
          {clockText(Math.max(0, remaining))}
        </span>
      </div>
      {notes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.noVoice}</p>
      ) : (
        <div className="grid gap-3">
          <div role="radiogroup" aria-label={t.voice} className="flex gap-2">
            {VOICES.map((voice) => (
              <label key={voice} className="choice-chip flex-1 justify-center">
                <input
                  type="radio"
                  name={voiceGroup}
                  className="sr-only"
                  checked={settings.voice === voice}
                  onChange={() => settings.change({ voice })}
                />
                {t.voices[voice]}
              </label>
            ))}
          </div>
          <p className="text-sm font-semibold text-chord">{t.voiceStarts[settings.voice]}</p>
        </div>
      )}
      <div className="grid grid-cols-3 gap-2">
        <Button
          variant="outline"
          aria-label={t.listen}
          disabled={notes.length === 0}
          onClick={() => player.play(notes, NOTE_SECONDS)}
        >
          <Volume2 aria-hidden size={18} strokeWidth={1.75} />
          {t.listenShort}
        </Button>
        <Button onClick={props.onToggle}>
          {running ? (
            <Pause aria-hidden size={18} strokeWidth={1.75} />
          ) : (
            <Play aria-hidden size={18} strokeWidth={1.75} />
          )}
          {running ? t.pause : started ? t.resume : t.start}
        </Button>
        <Button variant="outline" onClick={props.onSkip}>
          {t.skip}
          <SkipForward aria-hidden size={18} strokeWidth={1.75} />
        </Button>
      </div>
    </div>
  );
}

function WarmupDone({
  id,
  exercises,
  eventId,
}: {
  id: WarmupRoutine | WarmupExercise;
  exercises: number;
  eventId?: string | undefined;
}) {
  const t = useMessages().warmup;
  return (
    <div className="mx-auto grid w-full max-w-md justify-items-center gap-5 text-center">
      <CircleCheck aria-hidden size={72} strokeWidth={1.5} className="text-success" />
      <p className="eyebrow text-success">
        {t.doneSummary(Math.round(routineSeconds(id) / 60), exercises)}
      </p>
      <h1 className="text-3xl font-extrabold tracking-tight">{t.doneTitle}</h1>
      <div aria-hidden className="staff" />
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Droplet aria-hidden size={18} strokeWidth={1.75} className="text-primary" />
        {t.doneTip}
      </p>
      <div className="grid w-full gap-2">
        {eventId && <ButtonLink href={`/events/${eventId}`}>{t.openEvent}</ButtonLink>}
        <ButtonLink variant={eventId ? 'outline' : 'default'} href="/vocal">
          {t.moreExercises}
        </ButtonLink>
      </div>
    </div>
  );
}
