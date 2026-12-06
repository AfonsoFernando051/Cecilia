import { createAccountOnlyApiClient } from '@missa/api-client/http';
import type { SessionApi } from '@missa/api-client';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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
  const realServices = (me: SessionApi['me']) => {
    const api = createAccountOnlyApiClient({ me } as SessionApi);
    const listMine = vi.spyOn(api.ministries, 'listMine');
    return { listMine, services: { api, apiMode: 'real' as const } };
  };
  const account = {
    id: 'u',
    displayName: 'Pessoa',
    email: 'p@exemplo.invalid',
    isModerator: false,
  };

  it('has only the account for a signed-in person, without asking for ministries', async () => {
    const { services, listMine } = realServices(async () => account);

    const { result } = await renderCoreHook(useAccess, { userId: null, services });

    await waitFor(() => expect(result.current.state).toBe('account'));
    expect(listMine).not.toHaveBeenCalled();
  });

  it('is signed out without a session', async () => {
    const { services } = realServices(async () => null);

    const { result } = await renderCoreHook(useAccess, { userId: null, services });

    await waitFor(() => expect(result.current.state).toBe('signed-out'));
  });
});
