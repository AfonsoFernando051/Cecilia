'use client';

import { useEffect, useState } from 'react';
import { requestPersistentStorage, type StoragePersistence } from './persistent-storage';

/** Quando há cópias no aparelho, pede ao navegador que as proteja e devolve a resposta. */
export function usePersistentStorage(hasCopies: boolean): StoragePersistence {
  const [persistence, setPersistence] = useState<StoragePersistence>('unknown');
  useEffect(() => {
    if (!hasCopies) return;
    let active = true;
    void requestPersistentStorage(navigator.storage).then((answer) => {
      if (active) setPersistence(answer);
    });
    return () => {
      active = false;
    };
  }, [hasCopies]);
  return hasCopies ? persistence : 'unknown';
}
