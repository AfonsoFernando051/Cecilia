import { playedMoments, type PlayedMoment } from '@missa/domain';
import { useCallback, useState } from 'react';

export interface SetlistOpening {
  /** A posição no repertório inteiro, a partir de 1. */
  readonly position: number;
  /** Passar só pelas músicas do momento dela (BR82). */
  readonly momentOnly: boolean;
}

const clamp = (value: number, first: number, last: number) =>
  Math.min(Math.max(first, value), last);

const inMoment = (index: number, { start, length }: PlayedMoment) =>
  index >= start && index < start + length;

/**
 * A música em tela e por onde "Anterior" e "Próxima" passam: o repertório inteiro ou só o momento
 * dela (BR82). `move`, das teclas e do pedal, nunca sai do momento; `next`, do botão, que diz para
 * onde vai, leva ao seguinte.
 */
export function useSetlistNavigation(
  items: Parameters<typeof playedMoments>[0],
  opening: SetlistOpening,
) {
  const [requested, setRequested] = useState(opening.position - 1);
  const [onlyMoment, setOnlyMoment] = useState(opening.momentOnly);
  const index = clamp(requested, 0, Math.max(0, items.length - 1));

  const moments = playedMoments(items);
  const momentIndex = moments.findIndex((moment) => inMoment(index, moment));
  const current = moments[momentIndex];
  // Sem momentos não há o que separar: o repertório é um trecho só.
  const momentOnly = onlyMoment && moments.length > 1;
  const { start, length } =
    momentOnly && current ? current : { start: 0, length: Math.max(1, items.length) };
  const end = start + length - 1;
  const nextMoment = (momentOnly && index === end && moments[momentIndex + 1]) || null;

  const move = useCallback(
    (step: -1 | 1) => setRequested((from) => clamp(clamp(from, start, end) + step, start, end)),
    [start, end],
  );

  return {
    index,
    /** A posição e o total no que está sendo tocado. */
    position: index - start + 1,
    total: length,
    moments,
    momentIndex,
    momentOnly,
    /** Na última música do momento, o que "Próxima" abre. */
    nextMoment,
    isFirst: index === start,
    isLast: index === end && !nextMoment,
    move,
    previous: () => move(-1),
    next: () => (nextMoment ? setRequested(nextMoment.start) : move(1)),
    goTo: setRequested,
    playAll: () => setOnlyMoment(false),
    playMoment: (chosen: number) => {
      const moment = moments[chosen];
      if (!moment) return;
      setOnlyMoment(true);
      if (!inMoment(index, moment)) setRequested(moment.start);
    },
  };
}

export type SetlistNavigation = ReturnType<typeof useSetlistNavigation>;
