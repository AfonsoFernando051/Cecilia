'use client';

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { ImportedChordSheet } from './use-chord-sheet-import';

interface SheetFields {
  readonly chordPro: string;
  readonly originalKey: string;
}

/**
 * Põe no rascunho a cifra importada e permite voltar ao que havia antes. O "antes" é o que o
 * rascunho tem na hora de aplicar, não na hora em que o arquivo foi escolhido: a leitura
 * demora, e a pessoa pode continuar escrevendo.
 */
export function useImportUndo<Draft extends SheetFields>(
  draft: Draft,
  setDraft: Dispatch<SetStateAction<Draft>>,
) {
  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  }, [draft]);
  const [before, setBefore] = useState<SheetFields | null>(null);

  const apply = ({ chordPro, originalKey }: ImportedChordSheet) => {
    const { current } = latest;
    setBefore({ chordPro: current.chordPro, originalKey: current.originalKey });
    setDraft((now) => ({ ...now, chordPro, originalKey: originalKey ?? now.originalKey }));
  };

  const undo =
    before &&
    (() => {
      setBefore(null);
      setDraft((now) => ({ ...now, ...before }));
    });

  /** Depois de uma edição, desfazer a importação apagaria o que foi editado. */
  const forget = () => setBefore(null);

  return { apply, undo, forget };
}
