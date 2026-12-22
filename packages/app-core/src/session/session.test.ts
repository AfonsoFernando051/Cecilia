import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useActiveMinistry } from '../ministries/active-ministry';
import { renderCoreHook } from '../test/render-core-hook';
import { useSession } from './session';

describe('useSession', () => {
  it('goes from loading to signed out and signs in', async () => {
    const { result } = await renderCoreHook(useSession, { userId: null });
    await waitFor(() => expect(result.current.status).toBe('signed-out'));

    await act(() => result.current.signIn('ana@exemplo.invalid', 'x').then(() => undefined));

    await waitFor(() => expect(result.current.status).toBe('signed-in'));
    expect(result.current.user?.displayName).toBe('Ana Ribeiro');
  });

  it('signs up and signs out', async () => {
    const { result } = await renderCoreHook(useSession, { userId: null });

    await act(() =>
      result.current.signUp('Nova', 'nova@exemplo.invalid', '12345678').then(() => undefined),
    );
    await waitFor(() => expect(result.current.status).toBe('signed-in'));
    await act(() => result.current.signOut());

    await waitFor(() => expect(result.current.status).toBe('signed-out'));
  });

  it('never shows data of the previous account to the next one', async () => {
    const { result } = await renderCoreHook(() => ({
      session: useSession(),
      ministry: useActiveMinistry(),
    }));
    // Dois ministérios e o espaço pessoal.
    await waitFor(() => expect(result.current.ministry.ministries).toHaveLength(3));

    await act(() => result.current.session.signOut());
    await waitFor(() => expect(result.current.ministry.ministries).toEqual([]));
    await act(() =>
      result.current.session.signIn('bruno@exemplo.invalid', 'x').then(() => undefined),
    );

    await waitFor(() => expect(result.current.ministry.ministries).toHaveLength(2));
    expect(result.current.session.user?.displayName).toBe('Bruno Lima');
  });

  it('starts again on the personal space after signing out', async () => {
    const { result } = await renderCoreHook(() => ({
      session: useSession(),
      ministry: useActiveMinistry(),
    }));
    await waitFor(() => expect(result.current.ministry.active?.ministry.kind).toBe('personal'));
    act(() => result.current.ministry.select(MOCK_IDS.ministries.parish));
    expect(result.current.ministry.active?.ministry.kind).toBe('group');

    await act(() => result.current.session.signOut());
    await act(() =>
      result.current.session.signIn('ana@exemplo.invalid', 'x').then(() => undefined),
    );

    await waitFor(() => expect(result.current.ministry.active?.ministry.kind).toBe('personal'));
  });

  it('reports an error instead of signing out when the server is unreachable', async () => {
    const { result, mock } = await renderCoreHook(() => {
      return useSession();
    });
    await waitFor(() => expect(result.current.status).toBe('signed-in'));

    mock.controls.set({ offline: true });
    act(() => result.current.retry());

    // Com dados em cache a sessão continua; sem cache o estado seria `error`.
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.status).toBe('signed-in');
  });
});

const fromGoogle = {
  id: 'google-1',
  displayName: 'Pessoa Google',
  email: 'google@exemplo.invalid',
  isModerator: false,
  isAdmin: false,
};

describe('useSession with Google', () => {
  const open = async (googleIdentity?: () => Promise<string | null>) => {
    const view = await renderCoreHook(useSession, {
      userId: null,
      services: googleIdentity ? { googleIdentity } : {},
      // A demonstração não fala com o Google: o servidor de teste faz o papel dele.
      setup: (mock) => {
        Object.assign(mock.client.session, {
          signInWithGoogle: async (idToken: string) =>
            idToken === 'token-do-google' ? fromGoogle : Promise.reject(new Error('recusado')),
        });
      },
    });
    await waitFor(() => expect(view.result.current.status).toBe('signed-out'));
    return view;
  };

  it('is not offered where the platform has no way to ask Google for a credential', async () => {
    const { result } = await open();

    expect(result.current.signInWithGoogle).toBeNull();
  });

  it('asks the platform for the credential and switches to the account that came back', async () => {
    const { result } = await open(async () => 'token-do-google');

    await act(async () => {
      await expect(result.current.signInWithGoogle?.()).resolves.toEqual(fromGoogle);
    });

    await waitFor(() => expect(result.current.user).toEqual(fromGoogle));
    expect(result.current.status).toBe('signed-in');
  });

  it('stays signed out, without failing, when the person gives up', async () => {
    const { result } = await open(async () => null);

    await act(async () => {
      await expect(result.current.signInWithGoogle?.()).resolves.toBeNull();
    });

    expect(result.current.status).toBe('signed-out');
  });

  it('also takes a credential the platform already has, as the web button delivers', async () => {
    const { result } = await open();

    await act(async () => {
      await expect(result.current.signInWithGoogleCredential('token-do-google')).resolves.toEqual(
        fromGoogle,
      );
    });

    await waitFor(() => expect(result.current.user).toEqual(fromGoogle));
  });
});
