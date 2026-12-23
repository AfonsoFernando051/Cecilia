import type { AppVisibility, NetworkStatus } from '@missa/app-core';

/**
 * Abre o endereço numa aba nova, sem acesso de volta ao app. A aba nasce vazia porque, com
 * `noopener`, o navegador não diria se ela abriu.
 */
export function openInNewTab(url: string): Promise<void> {
  const tab = window.open('about:blank', '_blank');
  if (!tab) return Promise.reject(new Error('tab-not-opened'));
  tab.opener = null;
  tab.location.replace(url);
  return Promise.resolve();
}

export const browserNetwork: NetworkStatus = {
  isOnline: () => navigator.onLine,
  subscribe: (listener) => {
    window.addEventListener('online', listener);
    window.addEventListener('offline', listener);
    return () => {
      window.removeEventListener('online', listener);
      window.removeEventListener('offline', listener);
    };
  },
};

/** A aba à vista, pela Page Visibility: oculta, o afinador desliga o microfone (BR26). */
export const browserVisibility: AppVisibility = {
  isVisible: () => document.visibilityState === 'visible',
  subscribe: (listener) => {
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  },
};
