'use client';

import { useSyncExternalStore } from 'react';

const listenToFragment = (notify: () => void) => {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
};

/**
 * O fragmento do endereço, onde convites e repertórios compartilhados levam o código: o
 * navegador não o envia a servidor nenhum. `null` antes da hidratação.
 */
export function useLocationFragment(): string | null {
  return useSyncExternalStore(
    listenToFragment,
    () => window.location.hash,
    () => null,
  );
}
