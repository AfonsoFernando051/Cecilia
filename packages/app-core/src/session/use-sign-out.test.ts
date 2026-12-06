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
    await act(() => result.current.downloads.download('event-sunday'));
    expect(Object.keys(result.current.downloads.states)).not.toEqual([]);
    let done = false;

    await act(async () => {
      done = await result.current.out.signOut();
    });

    expect(done).toBe(true);
    await waitFor(() => expect(result.current.session.status).toBe('signed-out'));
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
