'use client';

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
import { CircleCheck, Play } from 'lucide-react';
import { useId, useState } from 'react';
import { PageHeader } from '../../components/page-header';
import { Button, buttonVariants } from '../../components/ui/button';
import { VocalLink } from './vocal-link';
import { Choices } from './choices';
import { EXERCISE_ICONS } from './exercise-icons';
import { useWarmupSettings } from './use-warmup-settings';
import { VocalSession } from './warmup-player';

const FEELINGS: readonly SessionFeeling[] = ['comfortable', 'hard', 'discomfort'];

/** Uma trilha para evoluir a voz: o nível e os exercícios; depois, o treino e a pergunta do fim. */
export function TrackScreen({ track }: { readonly track: VocalTrack }) {
  const t = useMessages().warmup;
  const settings = useWarmupSettings();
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
  const exercisesId = useId();
  const { steps } = levelOf(track, progress.level);
  const minutes = t.minutes(Math.round(trackSeconds(track, progress.level) / 60));

  return (
    <div className="grid max-w-xl gap-6">
      <PageHeader
        eyebrow={t.tracksTitle}
        title={t.tracks[track].title}
        description={<p>{t.tracks[track].goal}</p>}
      />
      <div className="grid gap-2">
        <Choices
          label={t.track.level}
          options={selectableLevels(track, progress).map(String)}
          nameOf={(level) => t.track.levelName(Number(level) + 1)}
          chosen={String(progress.level)}
          onChoose={(level) => onChoose(Number(level))}
        />
        <p className="text-sm font-semibold text-chord">
          {t.track.progress(progress.comfortable, SESSIONS_PER_LEVEL)}
        </p>
        {track === 'range' && progress.level < levelsOf(track).length - 1 && (
          <p className="text-sm text-muted-foreground">{t.track.rangeHint}</p>
        )}
      </div>
      <section aria-labelledby={exercisesId} className="grid gap-3">
        <h2 id={exercisesId} className="eyebrow text-muted-foreground">
          {t.track.exercises}
        </h2>
        <ul aria-labelledby={exercisesId} className="grid gap-2">
          {steps.map(({ exercise }) => {
            const Icon = EXERCISE_ICONS[exercise];
            return (
              <li key={exercise}>
                <VocalLink to={exercise} className="warmup-routine">
                  <span aria-hidden className="warmup-exercise-icon">
                    <Icon size={20} strokeWidth={1.75} />
                  </span>
                  <span className="grid min-w-0 flex-1">
                    <b className="text-foreground">{t.exercises[exercise].title}</b>
                    <span className="text-sm text-muted-foreground">
                      {t.exercises[exercise].short}
                    </span>
                  </span>
                </VocalLink>
              </li>
            );
          })}
        </ul>
      </section>
      <div className="grid gap-2">
        <Button onClick={onTrain}>
          <Play aria-hidden size={18} strokeWidth={1.75} />
          {t.track.train(minutes)}
        </Button>
        <p className="text-sm text-muted-foreground">{t.track.warmFirst}</p>
      </div>
    </div>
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
  const settings = useWarmupSettings();
  const { outcome, answer } = useTrackFeedback({
    track,
    progress: settings.progress,
    practiced,
    total,
    save: (progress) => settings.change({ progress }),
  });
  const question = useId();

  return (
    <div className="mx-auto grid w-full max-w-md justify-items-center gap-5 text-center">
      <CircleCheck aria-hidden size={72} strokeWidth={1.5} className="text-success" />
      <h1 className="text-3xl font-extrabold tracking-tight">{t.doneTitle}</h1>
      <div aria-hidden className="staff" />
      {heard.heard > 0 && (
        <p className="font-semibold text-chord">{ear.notes(heard.inPlace, heard.heard)}</p>
      )}
      {!outcome && (
        <div role="group" aria-labelledby={question} className="grid w-full gap-2">
          <p id={question} className="font-semibold">
            {t.question}
          </p>
          {FEELINGS.map((feeling) => (
            <Button key={feeling} variant="outline" onClick={() => answer(feeling)}>
              {t.feelings[feeling]}
            </Button>
          ))}
        </div>
      )}
      <p role="status" className={outcome ? 'text-muted-foreground' : 'sr-only'}>
        {outcome && t.outcomes[outcome]}
      </p>
      <VocalLink
        className={buttonVariants({ variant: outcome ? 'default' : 'ghost', className: 'w-full' })}
      >
        {t.back}
      </VocalLink>
    </div>
  );
}
