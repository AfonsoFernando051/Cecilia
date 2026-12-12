'use client';

import { useEffect } from 'react';

/** Mantém a tela acesa enquanto o modo músico está aberto, quando o navegador permite. */
export function useWakeLock(): void {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return undefined;
    let sentinel: WakeLockSentinel | null = null;
    let active = true;

    const acquire = async () => {
      try {
        const next = await navigator.wakeLock.request('screen');
        if (active) sentinel = next;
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
      active = false;
      document.removeEventListener('visibilitychange', reacquire);
      void sentinel?.release();
    };
  }, []);
}
