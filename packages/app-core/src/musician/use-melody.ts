'use client';

import { checkMelody, type MelodyRange } from '@missa/domain';
import { useState } from 'react';
import { useMessages } from '../platform/services';
import { usePreferences } from '../preferences/preferences';

/** O preenchimento das notas por quem lê, quando a versão não as traz. */
export interface MelodyDraft {
  readonly lowest: number | null;
  readonly highest: number | null;
  readonly error: string | undefined;
  readonly change: (lowest: number | null, highest: number | null) => void;
  /** Guarda as notas só para esta leitura; com erro, explica e não guarda. */
  readonly use: () => void;
}

/**
 * As notas da melodia de uma versão: as que vieram com ela ou as que a pessoa informou só para
 * si, que valem nesta leitura, como o tom pessoal (BR54).
 */
export function useMelody(versionId: string, published: MelodyRange | undefined) {
  const t = useMessages().melody;
  const { melodies, setMelody } = usePreferences();
  const [notes, setNotes] = useState<{ lowest: number | null; highest: number | null }>({
    lowest: null,
    highest: null,
  });
  const [error, setError] = useState<string | undefined>();

  const draft: MelodyDraft = {
    ...notes,
    error,
    change: (lowest, highest) => {
      setNotes({ lowest, highest });
      setError(undefined);
    },
    use: () => {
      const checked = checkMelody(notes.lowest, notes.highest);
      if (checked.ok && checked.value) setMelody(versionId, checked.value);
      else setError(t.errors[checked.ok ? 'incomplete' : checked.error]);
    },
  };
  return { melody: published ?? melodies[versionId] ?? null, draft };
}
