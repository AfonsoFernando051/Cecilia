'use client';

import { splitArtistCredit } from '@missa/domain';
import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { ImportedChordSheet } from './use-chord-sheet-import';

interface SheetFields {
  readonly chordPro: string;
  readonly originalKey: string;
  /** Só os rascunhos de música nova têm título e autor. */
  readonly title?: string;
  readonly artists?: readonly string[];
}

/** Os artistas do arquivo entram só se nenhum campo de artista foi preenchido. */
function fillArtistsIfBlank(
  current: readonly string[] | undefined,
  imported: string | null,
): readonly string[] | undefined {
  if (current === undefined || current.some((name) => name.trim() !== '') || !imported) {
    return current;
  }
  const names = splitArtistCredit(imported);
  return names.length > 0 ? names : current;
}

/** O campo do rascunho que a importação pode preencher: existe e ainda está vazio. */
function fillIfBlank(current: string | undefined, imported: string | null): string | undefined {
  return current !== undefined && current.trim() === '' && imported ? imported : current;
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

  const apply = ({ chordPro, originalKey, title, artist }: ImportedChordSheet) => {
    const { current } = latest;
    setBefore(current);
    setDraft((now) => ({
      ...now,
      chordPro,
      originalKey: originalKey ?? now.originalKey,
      ...('title' in now ? { title: fillIfBlank(now.title, title) } : {}),
      ...('artists' in now ? { artists: fillArtistsIfBlank(now.artists, artist) } : {}),
    }));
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
