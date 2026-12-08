'use client';

import {
  mediaProviderLabels,
  parseMediaReference,
  type SetlistDraftAction,
  type SetlistItem,
} from '@missa/domain';
import { useState } from 'react';
import { UNSUPPORTED_REFERENCE } from './reference-messages';

/** Link de referência de um item do rascunho: o que há, o que se digita e o que muda. */
export function useReferenceEditor(
  item: SetlistItem,
  dispatch: (action: SetlistDraftAction) => void,
) {
  /** `null` com o campo fechado. */
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = item.referenceUrl ? parseMediaReference(item.referenceUrl) : null;

  const close = () => {
    setTyped(null);
    setError(null);
  };
  const set = (referenceUrl: string | null) => {
    dispatch({ type: 'set-reference', itemKey: item.itemKey, referenceUrl });
    close();
  };

  return {
    provider: current ? mediaProviderLabels[current.provider] : null,
    editing: typed !== null,
    text: typed ?? '',
    error,
    open: () => setTyped(item.referenceUrl ?? ''),
    change: (text: string) => setTyped(text),
    cancel: close,
    confirm: () => {
      const reference = parseMediaReference(typed ?? '');
      if (reference) set(reference.url);
      else setError(UNSUPPORTED_REFERENCE);
    },
    remove: () => set(null),
  };
}
