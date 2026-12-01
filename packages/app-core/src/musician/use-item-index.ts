import { useCallback, useState } from 'react';

/** Posição atual no repertório, sempre dentro dos limites. `initialItem` começa em 1. */
export function useItemIndex(total: number, initialItem: number) {
  const [requested, setRequested] = useState(initialItem - 1);
  const last = Math.max(0, total - 1);
  const index = Math.min(Math.max(0, requested), last);
  const move = useCallback(
    (step: -1 | 1) => setRequested((current) => Math.min(Math.max(0, current + step), last)),
    [last],
  );

  return {
    index,
    isFirst: index === 0,
    isLast: index >= total - 1,
    next: () => move(1),
    previous: () => move(-1),
    move,
  };
}
