'use client';

import { useEffect } from 'react';
import { tunerEnabled } from '../tuner/tuner-enabled';

/** Instala o documento público de entrada offline no navegador. */
export function OfflineShell() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const release = process.env.OFFLINE_SHELL_RELEASE;
    const tuner = tunerEnabled() ? '' : '&tuner=off';
    void navigator.serviceWorker
      .register(`/offline-worker.js?release=${release}${tuner}`)
      .catch(() => {
        // Downloads e leitura pela API continuam disponíveis se o cache do app falhar.
      });
  }, []);

  return null;
}
