'use client';

import { DEFAULT_REFERENCE_A4, isReferenceA4 } from '@missa/chords';
import { useCallback, useState, useSyncExternalStore } from 'react';

/** Preferência deste navegador, não da conta (ADR-033, decisão 3). */
const STORAGE_KEY = 'missa-tuner-reference-a4';

/** Em hertz inteiros, de 430 a 450, como a tela oferece. */
function isOfferedReference(hertz: number): boolean {
  return Number.isInteger(hertz) && isReferenceA4(hertz);
}

/** Nada a observar: só esta tela muda o valor, e o estado dela já sabe. */
const noChanges = () => () => undefined;

function savedReference(): number {
  try {
    // Sem valor guardado, `Number(null)` é 0, que não é referência.
    const saved = Number(window.localStorage.getItem(STORAGE_KEY));
    return isOfferedReference(saved) ? saved : DEFAULT_REFERENCE_A4;
  } catch {
    // Armazenamento bloqueado pelo navegador: vale o padrão.
    return DEFAULT_REFERENCE_A4;
  }
}

/** Lá de referência do afinador, de 430 a 450 Hz, 440 Hz até a pessoa escolher outro. */
export function useReferenceA4() {
  const saved = useSyncExternalStore(noChanges, savedReference, () => DEFAULT_REFERENCE_A4);
  const [chosen, setChosen] = useState<number | null>(null);

  const setReferenceA4 = useCallback((hertz: number) => {
    if (!isOfferedReference(hertz)) return;
    setChosen(hertz);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(hertz));
    } catch {
      // Armazenamento bloqueado: a escolha vale até a página ser recarregada.
    }
  }, []);

  return { referenceA4: chosen ?? saved, setReferenceA4 };
}
