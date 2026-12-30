import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SOURCE = readFileSync('public/offline-worker.js', 'utf8');
const ORIGIN = 'https://cecilia.test';

interface Shown {
  readonly title: string;
  readonly options: { readonly body: string; readonly tag?: string; readonly data: unknown };
}
type Handler = (event: Record<string, unknown>) => void;

/** O service worker com as abas abertas dadas, para os avisos e os toques neles. */
function pushWorker(...paths: string[]) {
  const handlers = new Map<string, Handler>();
  const shown: Shown[] = [];
  const opened: string[] = [];
  const focused: string[] = [];
  const tabs = paths.map((path) => ({
    url: `${ORIGIN}${path}`,
    focus: async () => void focused.push(path),
    postMessage: () => undefined,
  }));
  const self = {
    location: new URL(`${ORIGIN}/offline-worker.js?release=teste`),
    addEventListener: (type: string, handler: Handler) => handlers.set(type, handler),
    registration: {
      showNotification: async (title: string, options: Shown['options']) =>
        void shown.push({ title, options }),
    },
    clients: { matchAll: async () => tabs, openWindow: async (path: string) => opened.push(path) },
  };
  runInNewContext(SOURCE, { self, URL, URLSearchParams });
  const dispatch = async (type: string, event: Record<string, unknown>) => {
    const waiting: Promise<unknown>[] = [];
    handlers.get(type)?.({ ...event, waitUntil: (work: Promise<unknown>) => waiting.push(work) });
    await Promise.all(waiting);
  };
  return {
    shown,
    opened,
    focused,
    receive: (payload: unknown) => dispatch('push', { data: { json: () => payload } }),
    tap: () =>
      dispatch('notificationclick', {
        notification: { close: () => undefined, data: shown.at(-1)?.options.data },
      }),
  };
}

const signup = {
  title: 'Conta nova no Cecília',
  body: 'Maria S. acabou de entrar.',
  kind: 'signup',
};

describe('the push messages in the service worker', () => {
  it('shows new accounts without replacing the previous notice, and opens the area (BR85)', async () => {
    const worker = pushWorker('/events');

    await worker.receive(signup);
    await worker.tap();

    expect(worker.shown[0]).toMatchObject({ title: signup.title, options: { body: signup.body } });
    expect(worker.shown[0]?.options.tag).toBeUndefined();
    expect(worker.opened).toEqual(['/admin']);
  });

  it('goes back to a tab that already shows the area', async () => {
    const worker = pushWorker('/admin');

    await worker.receive(signup);
    await worker.tap();

    expect(worker.focused).toEqual(['/admin']);
    expect(worker.opened).toEqual([]);
  });

  it('still opens the event of a reminder', async () => {
    const worker = pushWorker();

    await worker.receive({ title: 'Missa', body: 'Sábado', eventId: 'e1', kind: 'start' });
    await worker.tap();

    expect(worker.shown[0]?.options.tag).toBe('start:e1');
    expect(worker.opened).toEqual(['/events/e1']);
  });
});
