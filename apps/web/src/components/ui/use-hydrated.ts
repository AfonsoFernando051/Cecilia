'use client';

import { useSyncExternalStore } from 'react';

const nothingChanges = () => () => undefined;

/**
 * Falso no HTML do servidor e enquanto o React assume a página; verdadeiro depois. O que se
 * digita nesse intervalo some quando ele assume, e um envio recarrega a página.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    nothingChanges,
    () => true,
    () => false,
  );
}
