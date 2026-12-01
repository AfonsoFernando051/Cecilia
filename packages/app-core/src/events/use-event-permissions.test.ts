import { MOCK_IDS } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useEventPermissions } from './use-event-permissions';

const { ministries, users } = MOCK_IDS;

describe('useEventPermissions', () => {
  it('allows coordinators to manage events and names the ministry', async () => {
    const { result } = await renderCoreHook(() => useEventPermissions(ministries.parish));

    await waitFor(() => expect(result.current.canManageEvents).toBe(true));
    expect(result.current.ministryName).toBe('Ministério de Música Exemplo');
  });

  it('denies members without the capability', async () => {
    const { result } = await renderCoreHook(() => useEventPermissions(ministries.parish), {
      userId: users.bruno,
    });

    await waitFor(() => expect(result.current.ministryName).toBeDefined());
    expect(result.current.canManageEvents).toBe(false);
  });
});
