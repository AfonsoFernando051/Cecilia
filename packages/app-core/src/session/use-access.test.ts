import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
