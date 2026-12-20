import { isIP } from 'node:net';

/**
 * Os serviços de push dos navegadores a que o servidor aceita enviar. O endereço da inscrição vem
 * do navegador, e o servidor faz POST nele: a lista fechada impede que alguém o use para chegar a
 * outra máquina (SSRF), inclusive da rede interna (ADR-044).
 */
export interface WebPushServices {
  allows(endpoint: string): boolean;
}

/** O endereço maior que isso não é de serviço de push conhecido. */
export const MAX_ENDPOINT_LENGTH = 2048;

/** Chrome e os navegadores Chromium (Opera, Samsung Internet, Edge no Android). */
const KNOWN_HOSTS = ['fcm.googleapis.com'];
/** Firefox, Edge no Windows (WNS) e Safari: só subdomínios, como `web.push.apple.com`. */
const KNOWN_DOMAINS = ['push.services.mozilla.com', 'notify.windows.com', 'push.apple.com'];

function urlOf(endpoint: string): URL | null {
  if (endpoint.length > MAX_ENDPOINT_LENGTH || !URL.canParse(endpoint)) return null;
  const url = new URL(endpoint);
  return url.username || url.password || url.hash ? null : url;
}

const isKnownHost = (host: string) =>
  KNOWN_HOSTS.includes(host) || KNOWN_DOMAINS.some((domain) => host.endsWith(`.${domain}`));

/** HTTPS na porta 443, sem IP e num host da lista. */
export const knownWebPushServices: WebPushServices = {
  allows(endpoint) {
    const url = urlOf(endpoint);
    if (!url || url.protocol !== 'https:' || url.port !== '') return false;
    const host = url.hostname;
    return isIP(host.replace(/^\[|\]$/g, '')) === 0 && isKnownHost(host);
  },
};

/**
 * Só os testes: aceita exatamente as origens dadas, como um serviço de push local. Não há variável
 * de ambiente que afrouxe a lista em produção.
 */
export function webPushServicesAt(origins: readonly string[]): WebPushServices {
  return {
    allows(endpoint) {
      const url = urlOf(endpoint);
      return url !== null && origins.includes(url.origin);
    },
  };
}
