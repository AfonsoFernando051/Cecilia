'use client';

import { useMessages } from '@missa/app-core';
import {
  WARMUP_EXERCISES,
  routineSeconds,
  type WarmupExercise,
  type WarmupRoutine,
} from '@missa/domain';
import {
  AudioWaveform,
  Leaf,
  Mic,
  Play,
  TrendingUp,
  Type,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { PageHeader } from '../../components/page-header';
import { useWarmupSettings } from './use-warmup-settings';

const ROUTINES: readonly WarmupRoutine[] = ['before-event', 'quick', 'full'];

export const EXERCISE_ICONS: Readonly<Record<WarmupExercise, LucideIcon>> = {
  breathing: Wind,
  relaxation: Leaf,
  'lip-trill': Mic,
  siren: AudioWaveform,
  scales: TrendingUp,
  articulation: Type,
};

/** Rotinas para antes do evento e exercícios avulsos para quando a pessoa estiver à toa. */
export function WarmupScreen() {
  const t = useMessages().warmup;
  const routinesId = useId();
  const exercisesId = useId();
  const toggleId = useId();
  const settings = useWarmupSettings();

  return (
    <div className="grid max-w-3xl gap-8">
      <PageHeader eyebrow={t.eyebrow} title={t.title} description={<p>{t.intro}</p>} />
      <section aria-labelledby={routinesId} className="grid gap-3">
        <h2 id={routinesId} className="eyebrow text-muted-foreground">
          {t.routinesTitle}
        </h2>
        <ul aria-labelledby={routinesId} className="grid gap-2">
          {ROUTINES.map((routine) => (
            <li key={routine}>
              <Link href={`/warmup/${routine}`} className="warmup-routine">
                <span className="warmup-minutes font-mono">
                  {t.minutes(routineSeconds(routine) / 60)}
                </span>
                <span className="grid min-w-0 flex-1">
                  <b className="text-foreground">{t.routines[routine].title}</b>
                  <span className="text-sm text-muted-foreground">{t.routines[routine].text}</span>
                </span>
                <Play aria-hidden size={18} strokeWidth={1.75} className="text-primary" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby={exercisesId} className="grid gap-3">
        <h2 id={exercisesId} className="eyebrow text-muted-foreground">
          {t.exercisesTitle}
        </h2>
        <ul
          aria-labelledby={exercisesId}
          className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2"
        >
          {WARMUP_EXERCISES.map((exercise) => {
            const Icon = EXERCISE_ICONS[exercise];
            return (
              <li key={exercise}>
                <Link href={`/warmup/${exercise}`} className="warmup-exercise">
                  <span aria-hidden className="warmup-exercise-icon">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <b className="text-foreground">{t.exercises[exercise].title}</b>
                  <span className="text-xs text-muted-foreground">
                    {t.exercises[exercise].short}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
      <label className="panel flex cursor-pointer items-center gap-3 p-4 font-normal">
        <span className="grid flex-1 gap-0.5">
          <b id={`${toggleId}-title`} className="text-[15px]">
            {t.suggestToggle}
          </b>
          <span id={`${toggleId}-note`} className="text-sm text-muted-foreground">
            {t.suggestToggleNote}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          className="switch"
          aria-labelledby={`${toggleId}-title`}
          aria-describedby={`${toggleId}-note`}
          checked={settings.suggest}
          onChange={(event) => settings.change({ suggest: event.currentTarget.checked })}
        />
      </label>
    </div>
  );
}
