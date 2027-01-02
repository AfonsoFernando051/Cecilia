'use client';

import { withNextShape, type Chord, type ChosenShapes } from '@missa/chords';
import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useChordShapesStore } from '../platform/services';

interface ChordShapesValue {
  /** A forma que a pessoa escolheu para cada acorde, em todas as músicas (BR86). */
  readonly chosen: ChosenShapes;
  /** Passa à forma seguinte do acorde; `null` fora do app, onde não há o que mudar. */
  readonly showNextShape: ((chord: Chord) => void) | null;
}

const NO_CHOICE: ChosenShapes = {};

const ChordShapesContext = createContext<ChordShapesValue>({
  chosen: NO_CHOICE,
  showNextShape: null,
});

/** Lembrar é conveniência: sem ler nem guardar, a escolha vale nesta visita. */
const keepInMemory = () => undefined;

export function ChordShapesProvider({ children }: { children: ReactNode }) {
  const store = useChordShapesStore();
  const [chosen, setChosen] = useState(NO_CHOICE);
  const latest = useRef(NO_CHOICE);
  const loaded = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!store) return;
    loaded.current = store.read().then((saved) => {
      if (!saved) return;
      latest.current = saved;
      setChosen(saved);
    }, keepInMemory);
  }, [store]);

  const value = useMemo(
    () => ({
      chosen,
      showNextShape: (chord: Chord) => {
        // Espera o que o aparelho guardou: gravar antes apagaria as outras escolhas.
        void loaded.current.then(() => {
          latest.current = withNextShape(chord, latest.current);
          setChosen(latest.current);
          store?.write(latest.current).catch(keepInMemory);
        });
      },
    }),
    [chosen, store],
  );
  return <ChordShapesContext value={value}>{children}</ChordShapesContext>;
}

export const useChordShapes = (): ChordShapesValue => use(ChordShapesContext);

/** As escolhas como o aparelho as guardou; `null` quando não dá para ler. */
export function parseChosenShapes(stored: string | null): ChosenShapes | null {
  if (!stored) return null;
  try {
    const value: unknown = JSON.parse(stored);
    return isChosenShapes(value) ? value : null;
  } catch {
    return null;
  }
}

function isChosenShapes(value: unknown): value is ChosenShapes {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((shape) => typeof shape === 'string')
  );
}
