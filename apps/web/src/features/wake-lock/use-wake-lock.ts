'use client';

import { useEffect } from 'react';

/**
 * Mantém a tela acesa enquanto `active` (o modo músico aberto, o afinador ouvindo), quando o
 * navegador permite.
 */
export function useWakeLock(active = true): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return undefined;
    let sentinel: WakeLockSentinel | null = null;
    let current = true;

    const acquire = async () => {
      try {
        const next = await navigator.wakeLock.request('screen');
        if (current) sentinel = next;
        else await next.release();
      } catch {
        // Recurso opcional: bateria baixa ou política do navegador podem negar.
      }
    };
    const reacquire = () => {
      if (document.visibilityState === 'visible') void acquire();
    };

    void acquire();
    document.addEventListener('visibilitychange', reacquire);
    return () => {
      current = false;
      document.removeEventListener('visibilitychange', reacquire);
      void sentinel?.release();
    };
  }, [active]);
}
