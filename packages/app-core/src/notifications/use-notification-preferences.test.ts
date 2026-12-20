import { ApiError } from '@missa/api-client';
import { DEFAULT_NOTIFICATION_PREFERENCES, type NotificationPreferences } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  answered,
  failed,
  holdSaves,
  next,
  withoutEither,
  withoutSetlist,
} from '../test/held-saves';
import { renderCoreHook } from '../test/render-core-hook';
import { useNotificationPreferences } from './use-notification-preferences';

const loaded = async (options: Parameters<typeof renderCoreHook>[1] = {}) => {
  const rendered = await renderCoreHook(useNotificationPreferences, options);
  await waitFor(() => expect(rendered.result.current.preferences).not.toBeNull());
  return rendered;
};

describe('useNotificationPreferences (BR44)', () => {
  it('shows the defaults of an account that never chose', async () => {
    const { result } = await loaded();

    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(result.current.saveStatus).toBe('idle');
  });

  it('saves a choice for the whole account', async () => {
    const { result, mock } = await loaded();

    act(() => result.current.change(withoutSetlist));

    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
    expect(result.current.preferences).toEqual(withoutSetlist);
    expect(await mock.client.notifications.preferences()).toEqual(withoutSetlist);
    expect(result.current.error).toBeNull();
  });

  it('shows the choice at once, and says it is saving until the server answers', async () => {
    const { result, mock } = await loaded();
    const held = holdSaves(mock);

    act(() => result.current.change(withoutSetlist));

    await waitFor(() => expect(result.current.saveStatus).toBe('saving'));
    expect(result.current.preferences).toEqual(withoutSetlist);
    await next(held, answered);
    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
  });

  it('goes back to what was saved and explains when saving fails', async () => {
    const { result, mock } = await loaded();
    mock.controls.set({ failNext: 'server' });

    act(() => result.current.change(withoutSetlist));

    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(result.current.error).toBe('Não foi possível salvar a escolha. Tente de novo.');
  });

  it('goes back to what was saved when the connection drops', async () => {
    const { result, mock } = await loaded();
    mock.controls.set({ offline: true });

    act(() => result.current.change(withoutSetlist));

    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('reads again after a failure, because the server may have kept the choice', async () => {
    const { result, mock } = await loaded();
    const store = mock.client.notifications.changePreferences;
    mock.client.notifications.changePreferences = async (body) => {
      await store(body);
      throw new ApiError('network');
    };

    act(() => result.current.change(withoutSetlist));

    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    await waitFor(() => expect(result.current.preferences).toEqual(withoutSetlist));
  });

  it('reports a failure that did not come from the API too', async () => {
    const { result, mock } = await loaded();
    mock.client.notifications.changePreferences = () => Promise.reject(new TypeError('storage'));

    act(() => result.current.change(withoutSetlist));

    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('says when it could not read the preferences', async () => {
    const { result } = await renderCoreHook(useNotificationPreferences, {
      setup: ({ client }) => {
        client.notifications.preferences = () => Promise.reject(new ApiError('server'));
      },
    });

    await waitFor(() => expect(result.current.unknown).toBe(true));
    expect(result.current.preferences).toBeNull();
  });
});

describe('two choices in a row (DEM-096)', () => {
  /** A primeira escolha já saiu quando a segunda é feita. */
  const twoChoices = async () => {
    const rendered = await loaded();
    const held = holdSaves(rendered.mock);
    act(() => rendered.result.current.change(withoutSetlist));
    await waitFor(() => expect(held).toHaveLength(1));
    act(() => rendered.result.current.change(withoutEither));
    await waitFor(() => expect(rendered.result.current.preferences).toEqual(withoutEither));
    return { ...rendered, held };
  };

  it('sends the second only after the server answers the first', async () => {
    const { result, mock, held } = await twoChoices();
    expect(held.map(({ body }) => body)).toEqual([withoutSetlist]);

    await next(held, answered);

    await waitFor(() => expect(held.map(({ body }) => body)).toEqual([withoutEither]));
    expect(result.current.saveStatus).toBe('saving');
    expect(result.current.preferences).toEqual(withoutEither);
    await next(held, answered);
    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
    expect(await mock.client.notifications.preferences()).toEqual(withoutEither);
    expect(result.current.preferences).toEqual(withoutEither);
  });

  it('still sends the second when the first fails', async () => {
    const { result, mock, held } = await twoChoices();

    await next(held, failed);
    await next(held, answered);

    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
    expect(result.current.error).toBeNull();
    expect(result.current.preferences).toEqual(withoutEither);
    expect(await mock.client.notifications.preferences()).toEqual(withoutEither);
  });

  it('goes back to the first when the second fails', async () => {
    const { result, mock, held } = await twoChoices();

    await next(held, answered);
    await next(held, failed);

    await waitFor(() => expect(result.current.saveStatus).toBe('failed'));
    expect(result.current.preferences).toEqual(withoutSetlist);
    expect(await mock.client.notifications.preferences()).toEqual(withoutSetlist);
    expect(result.current.error).toBe('Não foi possível salvar a escolha. Tente de novo.');
  });

  it('ignores a reading that started before the choice and ends after it', async () => {
    const { result, mock } = await loaded();
    const readings: ((value: NotificationPreferences) => void)[] = [];
    mock.client.notifications.preferences = () =>
      new Promise((resolve) => void readings.push(resolve));
    act(() => result.current.retry());
    await waitFor(() => expect(readings).toHaveLength(1));

    act(() => result.current.change(withoutSetlist));
    await waitFor(() => expect(result.current.saveStatus).toBe('saved'));
    await act(async () => readings[0]?.(DEFAULT_NOTIFICATION_PREFERENCES));

    expect(result.current.preferences).toEqual(withoutSetlist);
  });
});
