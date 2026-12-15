import type { BrowserContext } from '@playwright/test';

export const SWITCH_CONTROL_PORT = 3203;

type Fault = 'up' | 'down' | 'tamper-manifest' | 'forbid-manifest';

const ask = (path: Fault | 'tampered') => fetch(`http://127.0.0.1:${SWITCH_CONTROL_PORT}/${path}`);

/** O repasse é um só para a suíte inteira: cada teste que provoca uma falha a desfaz. */
export const serverBackToNormal = () => ask('up');

const API_CUT = 'e2e_api_cut';

/** Neste navegador a web abre, mas a API não responde. */
export const cutApi = (context: BrowserContext) =>
  context.addCookies([{ name: API_CUT, value: '1', domain: 'localhost', path: '/' }]);

export const restoreApi = (context: BrowserContext) => context.clearCookies({ name: API_CUT });

/** O próximo download de repertório chega com o conteúdo alterado. */
export const tamperDownloads = () => ask('tamper-manifest');

export const tamperedDownloads = async () => Number(await (await ask('tampered')).text());

/** O pacote do repertório passa a ser recusado com 403, como para quem perdeu o acesso. */
export const forbidDownloads = () => ask('forbid-manifest');

/**
 * Sem rede para a página e para o service worker. O `setOffline` entra só no Chromium, onde
 * também avisa o app (`navigator.onLine`); no Firefox ele recusa a navegação antes do worker.
 */
export async function cutNetwork(context: BrowserContext, browserName: string) {
  if (browserName === 'chromium') await context.setOffline(true);
  await ask('down');
}

export async function restoreNetwork(context: BrowserContext) {
  await serverBackToNormal();
  await context.setOffline(false);
}
