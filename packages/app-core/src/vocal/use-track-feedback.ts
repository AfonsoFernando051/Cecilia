'use client';

import {
  NEW_TRACK,
  recordSession,
  type SessionFeeling,
  type SessionOutcome,
  type VocalProgress,
  type VocalTrack,
} from '@missa/domain';
import { useState } from 'react';
import { useClock } from '../platform/services';

export interface TrackFeedbackOptions {
  readonly track: VocalTrack;
  readonly progress: VocalProgress;
  /** Segundos de prática e a duração do nível. */
  readonly practiced: number;
  readonly total: number;
  readonly save: (progress: VocalProgress) => void;
}

export interface TrackFeedback {
  /** O que a resposta mudou na trilha; nulo até a pessoa responder. */
  readonly outcome: SessionOutcome | null;
  readonly answer: (feeling: SessionFeeling) => void;
}

/** Caso de uso do fim de um treino: a pessoa diz como a voz ficou e a trilha se ajusta (BR50). */
export function useTrackFeedback({
  track,
  progress,
  practiced,
  total,
  save,
}: TrackFeedbackOptions): TrackFeedback {
  const clock = useClock();
  const [outcome, setOutcome] = useState<SessionOutcome | null>(null);

  const answer = (feeling: SessionFeeling) => {
    if (outcome) return;
    const recorded = recordSession(track, progress[track] ?? NEW_TRACK, {
      feeling,
      practiced,
      total,
      now: clock(),
    });
    setOutcome(recorded.outcome);
    save({ ...progress, [track]: recorded.progress });
  };

  return { outcome, answer };
}
