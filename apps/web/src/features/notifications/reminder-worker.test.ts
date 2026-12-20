import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

/** O service worker é um arquivo estático da web; aqui ele roda num escopo de worker simulado. */
const SOURCE = readFileSync(join(import.meta.dirname, '../../../public/offline-worker.js'), 'utf8');
const ORIGIN = 'https://cecilia.test';

const reminder = {
  title: 'Missa das 10h',
  body: 'Começa em 1 hora.',
  eventId: 'e1',
  kind: 'start',
};

/** Uma aba aberta do app, que o worker pode focar e avisar. */
function tab(path: string, { focusFails = false } = {}) {
  const messages: unknown[] = [];
  return {
    url: new URL(path, ORIGIN).href,
    messages,
    focus: vi.fn(async () => {
      if (focusFails) throw new Error('InvalidAccessError');
    }),
    postMessage: (message: unknown) => messages.push(message),
  };
}

interface WorkerEvent {
  readonly data?: { json(): unknown } | null;
  readonly notification?: { readonly data: unknown; close(): void };
  waitUntil(promise: Promise<unknown>): void;
}

/** Carrega o worker com as abas abertas e guarda o que ele mostra e abre. */
function worker(tabs: ReturnType<typeof tab>[] = []) {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const showNotification = vi.fn(async (_title: string, _options: Record<string, unknown>) => {});
  const openWindow = vi.fn(async (_url: string) => {});
  runInNewContext(SOURCE, {
    self: {
      location: new URL('/offline-worker.js?release=r1', ORIGIN),
      registration: { showNotification },
      clients: { matchAll: async () => tabs, openWindow },
      addEventListener: (type: string, handler: (event: WorkerEvent) => void) =>
        handlers.set(type, handler),
    },
    URL,
  });
  const dispatch = async (type: string, event: Omit<WorkerEvent, 'waitUntil'>) => {
    const waiting: Promise<unknown>[] = [];
    handlers.get(type)?.({ ...event, waitUntil: (promise) => waiting.push(promise) });
    await Promise.all(waiting);
  };
  const close = vi.fn();
  return {
    showNotification,
    openWindow,
    close,
    receive: (json: () => unknown) => dispatch('push', { data: { json } }),
    receiveNothing: () => dispatch('push', { data: null }),
    click: (data: unknown) => dispatch('notificationclick', { notification: { data, close } }),
  };
}

const generic = [
  'Cecília',
  expect.objectContaining({ body: 'Há um aviso sobre os seus eventos.', data: { eventId: null } }),
];

describe('reminders in the service worker (BR45)', () => {
  it('shows the title, the text and the icon, and a newer reminder replaces the pending one', async () => {
    const { receive, showNotification } = worker();

    await receive(() => reminder);

    expect(showNotification.mock.calls).toEqual([
      [
        'Missa das 10h',
        {
          body: 'Começa em 1 hora.',
          lang: 'pt-BR',
          icon: '/icon.png',
          tag: 'start:e1',
          renotify: true,
          data: { eventId: 'e1' },
        },
      ],
    ]);
  });

  it.each([
    ['is not JSON', () => JSON.parse('{') as unknown],
    ['is not an object', () => 'texto'],
    ['has no title', () => ({ ...reminder, title: undefined })],
    ['has an event that is not a text', () => ({ ...reminder, eventId: 7 })],
  ])('still shows something when the message %s, as browsers require', async (_case, json) => {
    const { receive, showNotification } = worker();

    await receive(json);

    expect(showNotification.mock.calls).toEqual([generic]);
  });

  it('still shows something when the message has no content', async () => {
    const { receiveNothing, showNotification } = worker();

    await receiveNothing();

    expect(showNotification.mock.calls).toEqual([generic]);
  });

  it('opens the event in a new window when the app is closed', async () => {
    const { click, close, openWindow } = worker();

    await click({ eventId: 'e1' });

    expect(close).toHaveBeenCalled();
    expect(openWindow.mock.calls).toEqual([['/events/e1']]);
  });

  it('goes back to the tab that already shows the event, without touching it', async () => {
    const other = tab('/');
    const there = tab('/events/e1');
    const { click, openWindow } = worker([other, there]);

    await click({ eventId: 'e1' });

    expect(there.focus).toHaveBeenCalled();
    expect(there.messages).toEqual([]);
    expect(other.focus).not.toHaveBeenCalled();
    expect(openWindow).not.toHaveBeenCalled();
  });

  it.each(['/', '/events', '/calendar', '/songs?q=luz'])(
    'reuses a tab at %s, where nothing is being written, and asks it to open the event',
    async (path) => {
      const open = tab(path);
      const { click, openWindow } = worker([open]);

      await click({ eventId: 'e1' });

      expect(open.focus).toHaveBeenCalled();
      expect(open.messages).toEqual([{ type: 'open-event', eventId: 'e1' }]);
      expect(openWindow).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['the musician mode', '/play/e9'],
    ['the musician mode of a song', '/play/song/s1'],
    ['a chord sheet being written', '/songs/new'],
    ['a new version being written', '/songs/s1/new-version'],
    ['another event, whose setlist may have unsaved changes', '/events/e9'],
    ['an event being created', '/events/new'],
    ['a form of the account', '/profile'],
  ])('leaves %s alone and opens another tab', async (_case, path) => {
    const playing = tab(path);
    const { click, openWindow } = worker([playing]);

    await click({ eventId: 'e1' });

    expect(playing.focus).not.toHaveBeenCalled();
    expect(playing.messages).toEqual([]);
    expect(openWindow.mock.calls).toEqual([['/events/e1']]);
  });

  it('opens a window when the browser does not let it focus the tab', async () => {
    const { click, openWindow } = worker([tab('/', { focusFails: true })]);

    await click({ eventId: 'e1' });

    expect(openWindow.mock.calls).toEqual([['/events/e1']]);
  });

  it('keeps the address inside the events of the app, whatever the event is', async () => {
    const { click, openWindow } = worker();

    await click({ eventId: '../../evil.test' });

    expect(openWindow.mock.calls).toEqual([['/events/..%2F..%2Fevil.test']]);
  });

  it('opens the list of events, in a new window, from a notification without an event', async () => {
    const open = tab('/calendar');
    const { click, openWindow } = worker([open]);

    await click({ eventId: null });

    expect(open.messages).toEqual([]);
    expect(openWindow.mock.calls).toEqual([['/events']]);
  });
});
