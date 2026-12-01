import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useActiveMinistry } from './active-ministry';
import { useMinistryDetail } from './use-ministry-detail';

const { ministries, members, roles, users } = MOCK_IDS;

describe('useActiveMinistry', () => {
  it('starts on the first ministry and switches between them', async () => {
    const { result } = await renderCoreHook(useActiveMinistry);
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.active?.ministry.id).toBe(ministries.parish);
    expect(result.current.can('publish_setlists')).toBe(true);

    act(() => result.current.select(ministries.youth));

    expect(result.current.active?.ministry.id).toBe(ministries.youth);
    expect(result.current.can('publish_setlists')).toBe(false);
  });

  it('exposes the failure and retries', async () => {
    const { result, mock } = await renderCoreHook(useActiveMinistry, { userId: null });
    await waitFor(() => expect(result.current.error).toBeTruthy());
    expect(result.current.active).toBeNull();

    await mock.controls.signInAs(users.ana);
    act(() => result.current.retry());

    await waitFor(() => expect(result.current.loaded).toBe(true));
  });
});

describe('useMinistryDetail', () => {
  it('applies a change and returns its result', async () => {
    const { result } = await renderCoreHook(() => useMinistryDetail(ministries.parish));
    await waitFor(() => expect(result.current.query.data).toBeDefined());

    let invitationId: string | undefined;
    await act(async () => {
      const invitation = await result.current.run((api) =>
        api.ministries.createInvitation(ministries.parish, roles.parishMusicians),
      );
      invitationId = invitation?.id;
    });

    expect(invitationId).toBeDefined();
    expect(result.current.failure).toBeNull();
  });

  it('explains the last administrator rule', async () => {
    const { result } = await renderCoreHook(() => useMinistryDetail(ministries.parish));
    await waitFor(() => expect(result.current.query.data).toBeDefined());

    await act(async () => {
      await result.current.run((api) =>
        api.ministries.applyChange(ministries.parish, {
          kind: 'revoke-member',
          memberId: members.ana,
        }),
      );
    });

    expect(result.current.failure).toMatch(/ao menos um administrador/);
  });

  it('describes other failures', async () => {
    const { result, mock } = await renderCoreHook(() => useMinistryDetail(ministries.parish));
    await waitFor(() => expect(result.current.query.data).toBeDefined());
    mock.controls.set({ failNext: 'server' });

    await act(async () => {
      await result.current.run((api) => api.ministries.get(ministries.parish));
    });

    expect(result.current.failure).toMatch(/Tente de novo/);
  });
});
