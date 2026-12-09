import type { BrowserContext } from '@playwright/test';

export const SWITCH_CONTROL_PORT = 3203;

const server = (state: 'up' | 'down') => fetch(`http://127.0.0.1:${SWITCH_CONTROL_PORT}/${state}`);

/**
 * Sem rede para a página e para o service worker. O `setOffline` entra só no Chromium, onde
 * também avisa o app (`navigator.onLine`); no Firefox ele recusa a navegação antes do worker.
 */
export async function cutNetwork(context: BrowserContext, browserName: string) {
  if (browserName === 'chromium') await context.setOffline(true);
  await server('down');
}

export async function restoreNetwork(context: BrowserContext) {
  await server('up');
  await context.setOffline(false);
}
