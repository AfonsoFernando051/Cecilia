import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSignupNotices } from './signup-notices';

const asAdmin = { userId: MOCK_IDS.users.carla };

async function notices() {
  const rendered = await renderCoreHook(() => useSignupNotices(), asAdmin);
  await waitFor(() => expect(rendered.result.current.preferences).toBeDefined());
  return rendered;
}

describe('useSignupNotices (BR85)', () => {
  it('starts with both on and keeps two quick choices', async () => {
    const { result, mock } = await notices();
    expect(result.current.preferences).toEqual({ push: true, email: true });

    await act(async () => result.current.change({ email: false }));
    await act(async () => result.current.change({ push: false }));

    await waitFor(async () =>
      expect(await mock.client.admin.signupNotices()).toEqual({ push: false, email: false }),
    );
    expect(result.current.preferences).toEqual({ push: false, email: false });
    expect(result.current.failure).toBeNull();
  });

  it('goes back to what the server has when it refuses, and says so', async () => {
    const { result, mock } = await notices();
    mock.client.admin.changeSignupNotices = () => Promise.reject(new ApiError('server'));

    await act(async () => result.current.change({ email: false }));

    await waitFor(() => expect(result.current.failure).toContain('Não foi possível salvar'));
    expect(result.current.preferences).toEqual({ push: true, email: true });
  });
});
