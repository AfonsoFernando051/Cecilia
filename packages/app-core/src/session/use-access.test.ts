import { ApiError } from '@missa/api-client';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useActiveMinistry } from '../ministries/active-ministry';
import { realMinistry, realServices } from '../test/real-services';
import { renderCoreHook } from '../test/render-core-hook';
import { useAccess } from './use-access';
import { useSession } from './session';

describe('useAccess', () => {
  it('is ready for a signed-in member of a ministry', async () => {
    const { result } = await renderCoreHook(useAccess);

    expect(result.current.state).toBe('loading');
    await waitFor(() => expect(result.current.state).toBe('ready'));
  });

  it('is signed out without a session', async () => {
    const { result } = await renderCoreHook(useAccess, { userId: null });

    await waitFor(() => expect(result.current.state).toBe('signed-out'));
  });

  it('asks for onboarding when the account has no ministry', async () => {
    const { result } = await renderCoreHook(
      () => ({ access: useAccess(), session: useSession() }),
      { userId: null },
    );
    await waitFor(() => expect(result.current.access.state).toBe('signed-out'));

    await act(() =>
      result.current.session
        .signUp('Nova', 'nova@exemplo.invalid', '12345678')
        .then(() => undefined),
    );

    await waitFor(() => expect(result.current.access.state).toBe('onboarding'));
  });

  it('offers a retry when the server is unreachable', async () => {
    const { result, mock } = await renderCoreHook(useAccess, { offline: true });
    await waitFor(() => expect(result.current.state).toBe('error'));

    mock.controls.set({ offline: false });
    const access = result.current;
    act(() => {
      if (access.state === 'error') access.retry();
    });

    await waitFor(() => expect(result.current.state).toBe('ready'));
  });
});

describe('useAccess in real mode', () => {
  const open = async (options: Parameters<typeof realServices>[0] = {}) => {
    const real = realServices(options);
    const view = await renderCoreHook(
      () => ({ access: useAccess(), session: useSession(), ministry: useActiveMinistry() }),
      { userId: null, services: real.services },
    );
    return { ...real, ...view };
  };
  const state = (view: Awaited<ReturnType<typeof open>>) => view.result.current.access.state;

  it('is ready for a member, with the ministries of the API', async () => {
    const view = await open();

    await waitFor(() => expect(state(view)).toBe('ready'));
    expect(view.result.current.ministry.active?.ministry.name).toBe('Coro real');
    expect(view.asked).toHaveBeenCalledWith('/ministries', undefined);
  });

  it('asks for onboarding when the account has no ministry yet', async () => {
    const view = await open({ send: async () => ({ status: 200, body: [] }) });

    await waitFor(() => expect(state(view)).toBe('onboarding'));
  });

  it('is signed out without a session', async () => {
    const view = await open({
      me: async () => null,
      send: async () => ({ status: 401, body: undefined }),
    });

    await waitFor(() => expect(state(view)).toBe('signed-out'));
  });

  it('offers a retry when the ministries cannot be loaded', async () => {
    const view = await open({
      send: async () => {
        throw new ApiError('network');
      },
    });

    await waitFor(() => expect(state(view)).toBe('error'));
  });

  it('goes back to signed out, without the data, when the server ends the session', async () => {
    let revoked = false;
    const view = await open({
      send: async () =>
        revoked ? { status: 401, body: undefined } : { status: 200, body: [realMinistry] },
    });
    await waitFor(() => expect(state(view)).toBe('ready'));

    revoked = true;
    act(() => view.endSession());

    await waitFor(() => expect(state(view)).toBe('signed-out'));
    await waitFor(() => expect(view.result.current.ministry.ministries).toEqual([]));
  });
});
