import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fakeBrowser, type FakeBrowser } from './web-push-browser';

/** O que o serviço de push recebeu numa inscrição: os cabeçalhos e o conteúdo cifrado. */
export interface PushedMessage {
  readonly headers: IncomingHttpHeaders;
  readonly body: Buffer;
}

/** Um navegador inscrito no serviço de mentira: o corpo do `POST /push/subscriptions`. */
export interface SubscribedBrowser {
  readonly browser: FakeBrowser;
  readonly subscription: {
    readonly platform: 'web';
    readonly endpoint: string;
    readonly keys: FakeBrowser['keys'];
  };
  /** As mensagens que chegaram a este navegador, decifradas. */
  messages(): { readonly headers: IncomingHttpHeaders; readonly payload: unknown }[];
  /** O status das próximas respostas do serviço para este navegador. */
  answer(status: number): void;
  /** O serviço recebe os envios deste navegador e nunca responde. */
  hang(): void;
}

/**
 * Um serviço de push local (RFC 8030), para os testes de integração do envio: guarda o que
 * recebe em cada endereço e responde 201, ou o status pedido. O servidor só aceita enviar a ele
 * porque o teste dá a origem dele na configuração (`serviceOrigins`).
 */
export async function startFakePushService() {
  const received = new Map<string, PushedMessage[]>();
  const answers = new Map<string, number>();
  const hanging = new Set<string>();
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on('data', (chunk: Buffer) => chunks.push(chunk));
    request.on('end', () => {
      const path = request.url ?? '';
      const messages = received.get(path) ?? [];
      messages.push({ headers: request.headers, body: Buffer.concat(chunks) });
      received.set(path, messages);
      if (hanging.has(path)) return;
      response.writeHead(answers.get(path) ?? 201).end();
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const origin = `http://127.0.0.1:${port}`;

  return {
    origin,
    /** Um navegador novo, com as próprias chaves e um endereço só dele neste serviço. */
    browser(): SubscribedBrowser {
      const browser = fakeBrowser();
      const path = `/push/${randomUUID()}`;
      return {
        browser,
        subscription: { platform: 'web', endpoint: `${origin}${path}`, keys: browser.keys },
        messages: () =>
          (received.get(path) ?? []).map(({ headers, body }) => ({
            headers,
            payload: JSON.parse(browser.decrypt(body)) as unknown,
          })),
        answer: (status) => answers.set(path, status),
        hang: () => hanging.add(path),
      };
    },
    async stop() {
      server.close();
      server.closeAllConnections();
      await once(server, 'close');
    },
  };
}

export type FakePushService = Awaited<ReturnType<typeof startFakePushService>>;
