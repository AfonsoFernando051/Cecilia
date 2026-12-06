import { MOCK_IDS } from '@missa/api-client/mock';
import { createInMemoryOfflineStore } from '@missa/sync';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDownloads } from '../downloads/downloads';
import { renderCoreHook } from '../test/render-core-hook';
import { useSession } from './session';
import { useSignOut } from './use-sign-out';

const hook = () => ({ session: useSession(), downloads: useDownloads(), out: useSignOut() });

describe('useSignOut', () => {
  it('removes the downloads of the account and ends the session', async () => {
    const { result } = await renderCoreHook(hook);
    await waitFor(() => expect(result.current.session.status).toBe('signed-in'));
    await act(() => result.current.downloads.download(MOCK_IDS.events.sundayMass));
    expect(Object.keys(result.current.downloads.states)).not.toEqual([]);
    let done = false;

    await act(async () => {
      done = await result.current.out.signOut();
    });

    expect(done).toBe(true);
    await waitFor(() => expect(result.current.session.status).toBe('signed-out'));
    expect(result.current.downloads.states).toEqual({});
  });

  it('does not restore a download whose server response arrives after logout', async () => {
    const store = createInMemoryOfflineStore();
    const { result, mock } = await renderCoreHook(hook, {
      services: { openOfflineStore: () => store },
    });
    await waitFor(() => expect(result.current.downloads.ready).toBe(true));
    const eventId = MOCK_IDS.events.sundayMass;
    const revision = await mock.client.offline.manifest(eventId, 'download');
    let release = () => {};
    mock.client.offline.manifest = () =>
      new Promise((resolve) => {
        release = () => resolve(revision);
      });

    let download = Promise.resolve();
    act(() => {
      download = result.current.downloads.download(eventId);
    });
    await act(async () => {
      expect(await result.current.out.signOut()).toBe(true);
    });
    await act(async () => {
      release();
      await download;
    });

    expect(await store.list()).toHaveLength(0);
    expect(result.current.downloads.states).toEqual({});
  });

  it('explains a failure and keeps the session', async () => {
    const { result, mock } = await renderCoreHook(hook);
    await waitFor(() => expect(result.current.session.status).toBe('signed-in'));
    mock.client.session.signOut = async () => {
      throw new (await import('@missa/api-client')).ApiError('network');
    };
    let done = true;

    await act(async () => {
      done = await result.current.out.signOut();
    });

    expect(done).toBe(false);
    expect(result.current.out.error).toBe(
      'Não foi possível sair. Verifique a conexão e tente de novo.',
    );
    expect(result.current.session.status).toBe('signed-in');
  });
});
