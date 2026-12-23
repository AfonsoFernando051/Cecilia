import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

/** O service worker é um arquivo estático da web; aqui ele roda num escopo de worker simulado. */
const SOURCE = readFileSync(join(import.meta.dirname, '../../../public/offline-worker.js'), 'utf8');
const ORIGIN = 'https://cecilia.test';
const RELEASE = 'r2';

const page = (scripts: readonly string[]) =>
  `<!DOCTYPE html><html><head><link rel="stylesheet" href="/_next/static/css/app.css">${scripts
    .map((script) => `<script src="/_next/static/chunks/${script}.js"></script>`)
    .join('')}</head><body></body></html>`;

/** O que o servidor responde, por caminho; uma função é chamada a cada pedido. */
type Site = Record<string, () => Response>;

const html = (body: string) => () =>
  new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
const file = (body: string) => () => new Response(body);

function publishedSite(): Site {
  return {
    '/offline': html(page(['offline'])),
    '/metronome': html(page(['metronome'])),
    '/tuner': html(page(['tuner'])),
    '/tuner-worklet.js': file('registerProcessor("tuner-capture", class {});'),
    '/_next/static/css/app.css': file('body{}'),
    '/_next/static/chunks/offline.js': file('offline()'),
    '/_next/static/chunks/metronome.js': file('metronome()'),
    '/_next/static/chunks/tuner.js': file('tuner()'),
  };
}

type Input = string | URL | { readonly url: string };

const urlOf = (input: Input) =>
  new URL(
    typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    ORIGIN,
  );
const keyOf = (input: Input) => {
  const url = urlOf(input);
  return url.pathname + url.search;
};

interface ExtendableEvent {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEvent {
  readonly request: WorkerRequest;
  respondWith(response: Promise<Response>): void;
}

interface WorkerRequest {
  readonly url: string;
  readonly method: string;
  readonly mode: string;
}

/** Carrega o worker com um Cache Storage em memória e uma rede que o teste pode cortar. */
function installableWorker(site: Site = publishedSite(), query = `release=${RELEASE}`) {
  const network = { up: true };
  const fetch = vi.fn(async (input: Input) => {
    if (!network.up) throw new TypeError('Failed to fetch');
    const answer = site[urlOf(input).pathname];
    return answer ? answer() : new Response('', { status: 404 });
  });
  const storage = new Map<string, Map<string, Response>>();
  const cacheOf = (entries: Map<string, Response>) => ({
    put: async (input: Input, response: Response) => {
      entries.set(keyOf(input), response);
    },
    addAll: async (requests: readonly Input[]) => {
      for (const request of requests) {
        const response = await fetch(request);
        if (!response.ok) throw new TypeError(`addAll failed for ${keyOf(request)}`);
        entries.set(keyOf(request), response);
      }
    },
    match: async (input: Input) => entries.get(keyOf(input))?.clone(),
  });
  const caches = {
    open: async (name: string) => {
      const entries = storage.get(name) ?? new Map<string, Response>();
      storage.set(name, entries);
      return cacheOf(entries);
    },
    keys: async () => [...storage.keys()],
    delete: async (name: string) => storage.delete(name),
  };
  const handlers = new Map<string, (event: ExtendableEvent | FetchEvent) => void>();
  const self = {
    location: new URL(`/offline-worker.js?${query}`, ORIGIN),
    clients: { claim: async () => undefined },
    addEventListener: (type: string, handler: (event: ExtendableEvent | FetchEvent) => void) =>
      handlers.set(type, handler),
  };
  /** No navegador o Request aceita caminho relativo à origem do worker. */
  class WorkerScopeRequest extends Request {
    constructor(input: string, init?: RequestInit) {
      super(new URL(input, ORIGIN), init);
    }
  }
  runInNewContext(SOURCE, {
    self,
    caches,
    fetch,
    Request: WorkerScopeRequest,
    Response,
    URL,
  });

  const lifecycle = async (type: 'install' | 'activate') => {
    const waiting: Promise<unknown>[] = [];
    handlers.get(type)?.({ waitUntil: (promise) => waiting.push(promise) });
    await Promise.all(waiting);
  };

  return {
    network,
    fetch,
    install: () => lifecycle('install'),
    activate: () => lifecycle('activate'),
    /** O que o worker guardou para esta versão, por caminho. */
    kept: () => [...(storage.get(`missa-offline-shell-${RELEASE}`)?.keys() ?? [])].sort(),
    cacheNames: () => [...storage.keys()],
    seedCache: (name: string) => storage.set(name, new Map()),
    /** A resposta do worker, ou `undefined` quando ele deixa o pedido seguir para a rede. */
    request: async (path: string, { mode = 'no-cors', method = 'GET', origin = ORIGIN } = {}) => {
      let answer: Promise<Response> | undefined;
      handlers.get('fetch')?.({
        request: { url: new URL(path, origin).href, method, mode },
        respondWith: (response) => {
          answer = response;
        },
      });
      return answer && (await answer);
    },
  };
}

const navigate = (worker: ReturnType<typeof installableWorker>, path: string) =>
  worker.request(path, { mode: 'navigate' });

describe('offline worker', () => {
  it('keeps the entry, the metronome and the microphone processor when the build has no tuner', async () => {
    const site = publishedSite();
    delete site['/tuner'];
    const worker = installableWorker(site, `release=${RELEASE}&tuner=off`);

    await worker.install();

    expect(worker.kept()).toEqual([
      '/_next/static/chunks/metronome.js',
      '/_next/static/chunks/offline.js',
      '/_next/static/css/app.css',
      '/metronome',
      '/offline',
      '/tuner-worklet.js',
    ]);
  });

  it('keeps the offline entry, the metronome and the tuner with their files, and nothing else', async () => {
    const worker = installableWorker();

    await worker.install();

    expect(worker.kept()).toEqual([
      '/_next/static/chunks/metronome.js',
      '/_next/static/chunks/offline.js',
      '/_next/static/chunks/tuner.js',
      '/_next/static/css/app.css',
      '/metronome',
      '/offline',
      '/tuner',
      '/tuner-worklet.js',
    ]);
  });

  it.each(['/offline', '/metronome', '/tuner', '/tuner-worklet.js'])(
    'installs nothing when %s is unavailable',
    async (missing) => {
      const site = publishedSite();
      site[missing] = () => new Response('', { status: 503 });
      const worker = installableWorker(site);

      await expect(worker.install()).rejects.toThrow();

      expect(worker.cacheNames()).toEqual([]);
    },
  );

  it.each(['/offline', '/metronome', '/tuner'])(
    'installs nothing when %s comes without the files of the build',
    async (broken) => {
      const site = publishedSite();
      site[broken] = html('<!DOCTYPE html><p>Manutenção</p>');
      const worker = installableWorker(site);

      await expect(worker.install()).rejects.toThrow();

      expect(worker.cacheNames()).toEqual([]);
    },
  );

  it('keeps fresh pages, not copies from the HTTP cache, with no cookies or redirects', async () => {
    const worker = installableWorker();

    await worker.install();

    for (const path of ['/offline', '/metronome', '/tuner']) {
      expect(worker.fetch).toHaveBeenCalledWith(path, {
        cache: 'reload',
        credentials: 'omit',
        redirect: 'error',
      });
    }
  });

  it('opens the tuner kept on the device without network, whatever the way back', async () => {
    const worker = installableWorker();
    await worker.install();
    worker.network.up = false;

    const response = await navigate(worker, '/tuner?back=%2Fplay%2Fe1%3Fitem%3D2');

    expect(response?.status).toBe(200);
    expect(await response?.text()).toBe(page(['tuner']));
  });

  it('opens the metronome kept on the device without network (BR55)', async () => {
    const worker = installableWorker();
    await worker.install();
    worker.network.up = false;

    const response = await navigate(worker, '/metronome?back=%2Foffline');

    expect(await response?.text()).toBe(page(['metronome']));
  });

  it('prefers the tuner from the network when there is one', async () => {
    const site = publishedSite();
    const worker = installableWorker(site);
    await worker.install();
    site['/tuner'] = html('nova versão');

    const response = await navigate(worker, '/tuner');

    expect(await response?.text()).toBe('nova versão');
  });

  it('serves the tuner worklet from the device, without asking the network', async () => {
    const worker = installableWorker();
    await worker.install();
    worker.fetch.mockClear();
    worker.network.up = false;

    const response = await worker.request('/tuner-worklet.js', { mode: 'same-origin' });

    expect(await response?.text()).toBe('registerProcessor("tuner-capture", class {});');
    expect(worker.fetch).not.toHaveBeenCalled();
  });

  it('sends the start page to the offline entry without network', async () => {
    const worker = installableWorker();
    await worker.install();
    worker.network.up = false;

    const response = await navigate(worker, '/');

    expect(response?.status).toBe(302);
    expect(response?.headers.get('location')).toBe(`${ORIGIN}/offline`);
    expect(await (await navigate(worker, '/offline'))?.text()).toBe(page(['offline']));
  });

  it('leaves other pages, the API, other sites and writes to the network', async () => {
    const worker = installableWorker();
    await worker.install();

    expect(await navigate(worker, '/events')).toBeUndefined();
    expect(await worker.request('/api/v1/me')).toBeUndefined();
    expect(await worker.request('/tuner', { method: 'POST' })).toBeUndefined();
    expect(
      await worker.request('/tuner-worklet.js', { origin: 'https://outro.example' }),
    ).toBeUndefined();
  });

  it('drops the shell of older releases when it takes over', async () => {
    const worker = installableWorker();
    worker.seedCache('missa-offline-shell-r1');
    worker.seedCache('outro-cache');
    await worker.install();

    await worker.activate();

    expect(worker.cacheNames().sort()).toEqual(['missa-offline-shell-r2', 'outro-cache']);
  });

  it('opens the vocal training kept in the offline entry when there is no network (BR50)', async () => {
    const worker = installableWorker();
    await worker.install();
    const open = async (path: string) =>
      (await worker.request(path, { mode: 'navigate' }))?.headers.get('location');
    worker.network.up = false;

    expect(await open('/vocal')).toBe(`${ORIGIN}/offline?vocal=`);
    expect(await open('/vocal/siren')).toBe(`${ORIGIN}/offline?vocal=siren`);
    expect(await open('/vocal/before-event?event=1')).toBe(`${ORIGIN}/offline?vocal=before-event`);
  });

  it('leaves the vocal training to the network while there is one, and keeps no page of it', async () => {
    const worker = installableWorker({ ...publishedSite(), '/vocal': html(page(['vocal'])) });
    await worker.install();

    const answer = await worker.request('/vocal', { mode: 'navigate' });

    expect(await answer?.text()).toContain('vocal.js');
    expect(worker.kept().some((path) => path.startsWith('/vocal'))).toBe(false);
  });
});
