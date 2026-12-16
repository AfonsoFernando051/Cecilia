import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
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

describe('useNotificationPreferences (BR44)', () => {
  it('shows the defaults of an account that never chose', async () => {
    const { result } = await loaded();

    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
  });

  it('saves a choice for the whole account', async () => {
    const { result, mock } = await loaded();

    await act(() => result.current.change(withoutSetlist));

    expect(result.current.preferences).toEqual(withoutSetlist);
    expect(await mock.client.notifications.preferences()).toEqual(withoutSetlist);
    expect(result.current.error).toBeNull();
  });

  it('shows the choice at once, before the server answers', async () => {
    const { result } = await loaded();
    let saving: Promise<void> = Promise.resolve();

    act(() => {
      saving = result.current.change(withoutSetlist);
    });

    expect(result.current.preferences).toEqual(withoutSetlist);
    await act(() => saving);
  });

  it('goes back to what was saved and explains when saving fails', async () => {
    const { result, mock } = await loaded();
    mock.controls.set({ failNext: 'server' });

    await act(() => result.current.change(withoutSetlist));

    expect(result.current.preferences).toEqual(DEFAULT_NOTIFICATION_PREFERENCES);
    expect(result.current.error).toBe('Não foi possível salvar a escolha. Tente de novo.');
  });

  it('says when it could not read the preferences', async () => {
    const { result } = await renderCoreHook(useNotificationPreferences, {
      setup: (mock) => mock.controls.set({ failNext: 'server' }),
    });

    await waitFor(() => expect(result.current.unknown).toBe(true));
    expect(result.current.preferences).toBeNull();
  });
});
