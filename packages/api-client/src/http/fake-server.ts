/** Servidor de mentira para os testes dos adaptadores: responde por `MÉTODO /caminho`. */
export interface Call {
  readonly route: string;
  readonly body: unknown;
  readonly headers: Record<string, string>;
  readonly credentials: string | undefined;
}

export interface Reply {
  readonly status: number;
  readonly body?: unknown;
}

type Handler = Reply | ((call: Call) => Reply);

export const BASE_URL = 'https://api.test/api/v1';

export const user = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Pessoa Teste',
  email: 'pessoa@exemplo.invalid',
  isModerator: false,
  isAdmin: false,
};

export const tokens = (suffix: string) => ({
  accessToken: `access-${suffix}`,
  refreshToken: `refresh-${suffix}`,
  expiresIn: 900,
});

/** Cada rota tem uma fila de respostas; a última se repete. */
export function fakeServer(routes: Record<string, Handler | Handler[]> = {}) {
  const calls: Call[] = [];
  const queues = new Map(
    Object.entries(routes).map(([route, handlers]) => [route, [handlers].flat()]),
  );
  let online = true;

  const fetch = async (url: string | URL | Request, init: RequestInit = {}) => {
    if (!online) throw new TypeError('Network request failed');
    const route = `${init.method ?? 'GET'} ${String(url).replace(BASE_URL, '')}`;
    const call: Call = {
      route,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: (init.headers ?? {}) as Record<string, string>,
      credentials: init.credentials,
    };
    calls.push(call);
    const queue = queues.get(route);
    const handler = queue && queue.length > 1 ? queue.shift() : queue?.[0];
    if (!handler) throw new Error(`Rota sem resposta no teste: ${route}`);
    const reply = typeof handler === 'function' ? handler(call) : handler;
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status,
    });
  };

  return {
    fetch: fetch as typeof globalThis.fetch,
    calls,
    routes: () => calls.map((call) => call.route),
    goOffline: () => {
      online = false;
    },
  };
}
