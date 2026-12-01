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
    await waitFor(() => expect(result.current.ministry.ministries).toHaveLength(2));

    await act(() => result.current.session.signOut());
    await waitFor(() => expect(result.current.ministry.ministries).toEqual([]));
    await act(() =>
      result.current.session.signIn('bruno@exemplo.invalid', 'x').then(() => undefined),
    );

    await waitFor(() => expect(result.current.ministry.ministries).toHaveLength(1));
    expect(result.current.session.user?.displayName).toBe('Bruno Lima');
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
