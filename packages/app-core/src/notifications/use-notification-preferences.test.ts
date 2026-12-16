import { ApiError } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useNotificationPreferences } from './use-notification-preferences';

const loaded = async (options: Parameters<typeof renderCoreHook>[1] = {}) => {
  const rendered = await renderCoreHook(useNotificationPreferences, options);
  await waitFor(() => expect(rendered.result.current.preferences).not.toBeNull());
  return rendered;
};

const withoutSetlist = {
  ...DEFAULT_NOTIFICATION_PREFERENCES,
  setlist: { ...DEFAULT_NOTIFICATION_PREFERENCES.setlist, enabled: false },
};

const withoutEither = {
  ...withoutSetlist,
  start: { ...withoutSetlist.start, enabled: false },
};

interface HeldSave {
  readonly body: NotificationPreferences;
  /** O servidor grava agora e responde. */
  readonly answer: () => Promise<void>;
  /** A resposta não chega, como numa queda da rede. */
  readonly fail: () => void;
}

/** Segura cada salvamento até o teste mandar o servidor responder, como numa rede lenta. */
function holdSaves(mock: MockApiClient): HeldSave[] {
  const store = mock.client.notifications.changePreferences;
  const held: HeldSave[] = [];
  mock.client.notifications.changePreferences = (body) =>
    new Promise((resolve, reject) => {
      held.push({
        body,
        answer: async () => resolve(await store(body)),
        fail: () => reject(new ApiError('network')),
      });
    });
  return held;
}

type Rendered = Awaited<ReturnType<typeof loaded>>;

/**
 * Responde primeiro o pedido mais novo, como a rede às vezes faz, até a tela parar de salvar.
 * `fails` diz quais pedidos não têm resposta.
 */
async function answerNewestFirst(
  { result }: Rendered,
  held: HeldSave[],
  fails: (body: NotificationPreferences) => boolean,
) {
  for (;;) {
    await waitFor(() =>
      expect(held.length > 0 || result.current.saveStatus !== 'saving').toBe(true),
    );
    const save = held.pop();
    if (!save) return;
    await act(async () => (fails(save.body) ? save.fail() : save.answer()));
  }
}

describe('useNotificationPreferences (BR44)', () => {
  it('shows the defaults of an account that never chose', async () => {
    const { result } = await loaded();

    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(result.current.saveStatus).toBe('idle');
  });

  it('saves a choice for the whole account', async () => {
    const { result, mock } = await loaded();

    await act(() => result.current.change(withoutSetlist));

    expect(result.current.preferences).toEqual(withoutSetlist);
    expect(await mock.client.notifications.preferences()).toEqual(withoutSetlist);
    expect(result.current.saveStatus).toBe('saved');
    expect(result.current.error).toBeNull();
  });

  it('shows the choice at once, and says it is saving until the server answers', async () => {
    const { result } = await loaded();
    let saving: Promise<void> = Promise.resolve();

    act(() => {
      saving = result.current.change(withoutSetlist);
    });

    expect(result.current.preferences).toEqual(withoutSetlist);
    expect(result.current.saveStatus).toBe('saving');
    await act(() => saving);
    expect(result.current.saveStatus).toBe('saved');
  });

  it('goes back to what was saved and explains when saving fails', async () => {
    const { result, mock } = await loaded();
    mock.controls.set({ failNext: 'server' });

    await act(() => result.current.change(withoutSetlist));

    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(result.current.saveStatus).toBe('failed');
    expect(result.current.error).toBe('Não foi possível salvar a escolha. Tente de novo.');
  });

  it('goes back to what was saved when the connection drops', async () => {
    const { result, mock } = await loaded();
    mock.controls.set({ offline: true });

    await act(() => result.current.change(withoutSetlist));

    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(result.current.saveStatus).toBe('failed');
  });

  it('says when it could not read the preferences', async () => {
    const { result } = await renderCoreHook(useNotificationPreferences, {
      setup: (mock) => mock.controls.set({ failNext: 'server' }),
    });

    await waitFor(() => expect(result.current.unknown).toBe(true));
    expect(result.current.preferences).toBeNull();
  });
});

describe('two choices in a row (DEM-096)', () => {
  it('keeps the last choice when the server answers out of order', async () => {
    const rendered = await loaded();
    const { result, mock } = rendered;
    const held = holdSaves(mock);

    act(() => void result.current.change(withoutSetlist));
    act(() => void result.current.change(withoutEither));
    await answerNewestFirst(rendered, held, () => false);

    expect(result.current.saveStatus).toBe('saved');
    expect(await mock.client.notifications.preferences()).toEqual(withoutEither);
    expect(result.current.preferences).toEqual(withoutEither);
  });

  it('shows what the server kept when an earlier save fails after a later one', async () => {
    const rendered = await loaded();
    const { result, mock } = rendered;
    const held = holdSaves(mock);

    act(() => void result.current.change(withoutSetlist));
    act(() => void result.current.change(withoutEither));
    await answerNewestFirst(rendered, held, (body) => body === withoutSetlist);

    expect(result.current.preferences).toEqual(await mock.client.notifications.preferences());
  });

  it('goes back to what the server kept when the last of them fails', async () => {
    const rendered = await loaded();
    const { result, mock } = rendered;
    const held = holdSaves(mock);

    act(() => void result.current.change(withoutSetlist));
    act(() => void result.current.change(withoutEither));
    await answerNewestFirst(rendered, held, (body) => body === withoutEither);

    expect(result.current.saveStatus).toBe('failed');
    expect(result.current.preferences).toEqual(await mock.client.notifications.preferences());
    expect(result.current.error).toBe('Não foi possível salvar a escolha. Tente de novo.');
  });
});
