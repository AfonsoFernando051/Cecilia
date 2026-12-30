'use client';

import { hasMoment, normalizeMomentName } from '@missa/domain';
import { useState } from 'react';
import { useMessages } from '../platform/services';
import type { MomentsEditor } from './use-setlist-editor';

/** O campo do nome de um momento novo, no repertório e no template (BR75). */
export function useNewMoment({ draft, dispatch }: MomentsEditor) {
  const t = useMessages();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const typed = normalizeMomentName(name);
  const change = (next: string) => {
    setName(next);
    setError(null);
  };
  return {
    name,
    /** O nome arrumado; vazio enquanto não há o que adicionar. */
    typed,
    error,
    change,
    clear: () => change(''),
    add: () => {
      if (!typed) return;
      if (hasMoment(draft, typed)) return setError(t.setlist.momentNameTaken);
      dispatch({ type: 'add-moment', momentName: typed });
      change('');
    },
  };
}
