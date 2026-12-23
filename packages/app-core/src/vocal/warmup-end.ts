import {
  isMostlyDone,
  isWarmupRoutine,
  routineSeconds,
  type VocalExercise,
  type WarmupRoutine,
} from '@missa/domain';
import type { Messages } from '@missa/i18n';
import type { WarmupSessionController } from './use-warmup-session';

export interface WarmupEnd {
  /** A pessoa praticou ao menos metade; sem isso, não se diz que a voz aqueceu ou descansou. */
  readonly complete: boolean;
  readonly title: string;
  readonly tip: string;
  /** O tempo e os exercícios feitos, não os previstos. */
  readonly summary: string;
  /** As notas ouvidas pelo microfone; nulo sem elas. */
  readonly notes: string | null;
}

type FinishedWarmup = Pick<WarmupSessionController, 'practiced' | 'exercises'> & {
  readonly voice: Pick<WarmupSessionController['voice'], 'totals'>;
};

/** O fim de uma rotina ou de um exercício avulso, igual na web e no app. */
export function describeWarmupEnd(
  id: WarmupRoutine | VocalExercise,
  { practiced, exercises, voice }: FinishedWarmup,
  { warmup: t }: Messages,
): WarmupEnd {
  const complete = isMostlyDone(practiced, routineSeconds(id));
  const { inPlace, heard } = voice.totals;
  return {
    complete,
    ...textsOf(id, complete, t),
    summary: t.doneSummary(Math.round(practiced / 60), exercises),
    notes: heard > 0 ? t.ear.notes(inPlace, heard) : null,
  };
}

function textsOf(id: WarmupRoutine | VocalExercise, complete: boolean, t: Messages['warmup']) {
  const kind = id === 'cool-down' ? 'coolDown' : isWarmupRoutine(id) ? 'routine' : 'exercise';
  const done = {
    coolDown: { title: t.coolDownDoneTitle, tip: t.coolDownDoneTip },
    routine: { title: t.doneTitle, tip: t.doneTip },
    exercise: { title: t.exerciseDoneTitle, tip: t.doneTip },
  };
  const short = {
    coolDown: { title: t.shortTitle, tip: t.coolDownShortTip },
    routine: { title: t.shortTitle, tip: t.shortTip },
    exercise: { title: t.shortTitle, tip: t.exerciseShortTip },
  };
  return (complete ? done : short)[kind];
}
