'use client';

import { useEffect } from 'react';

/** Instala o documento público de entrada offline no navegador. */
export function OfflineShell() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const release = process.env.OFFLINE_SHELL_RELEASE;
    void navigator.serviceWorker.register(`/offline-worker.js?release=${release}`).catch(() => {
      // Downloads e leitura pela API continuam disponíveis se o cache do app falhar.
    });
  }, []);

  return null;
}
