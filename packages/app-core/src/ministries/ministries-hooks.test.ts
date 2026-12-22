import { MOCK_IDS } from '@missa/api-client/mock';
import { ptBR } from '@missa/i18n';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useApi } from '../platform/services';
import { useActiveMinistry } from './active-ministry';
import { useMinistryDetail } from './use-ministry-detail';

const { ministries, members, roles, users } = MOCK_IDS;

describe('useActiveMinistry', () => {
  it('switches between the ministries', async () => {
    const { result } = await renderCoreHook(useActiveMinistry);
    await waitFor(() => expect(result.current.loaded).toBe(true));

    act(() => result.current.select(ministries.parish));
    expect(result.current.active?.ministry.id).toBe(ministries.parish);
    expect(result.current.can('publish_setlists')).toBe(true);

    act(() => result.current.select(ministries.youth));

    expect(result.current.active?.ministry.id).toBe(ministries.youth);
    expect(result.current.can('publish_setlists')).toBe(false);
  });

  it('starts on the personal space, wherever it is in the list', async () => {
    const { result } = await renderCoreHook(() => ({ mine: useActiveMinistry(), api: useApi() }));
    await waitFor(() => expect(result.current.mine.loaded).toBe(true));

    await act(async () => {
      await result.current.api.ministries.openPersonalSpace();
      result.current.mine.retry();
    });

    await waitFor(() => expect(result.current.mine.active?.ministry.kind).toBe('personal'));
    expect(result.current.mine.ministries[0]?.ministry.id).toBe(ministries.parish);
    act(() => result.current.mine.select(ministries.youth));
    expect(result.current.mine.active?.ministry.id).toBe(ministries.youth);
  });

  it('goes on in the ministry chosen in this visit, and tells the platform about a new choice', async () => {
    const ministryChoice = { read: () => ministries.youth, write: vi.fn() };
    const { result } = await renderCoreHook(useActiveMinistry, { services: { ministryChoice } });
    await waitFor(() => expect(result.current.active?.ministry.id).toBe(ministries.youth));

    act(() => result.current.select(ministries.parish));

    expect(ministryChoice.write).toHaveBeenCalledWith(ministries.parish);
  });

  it('falls back to the personal space when the person left the chosen ministry', async () => {
    const ministryChoice = { read: () => 'ministry-left', write: vi.fn() };
    const { result } = await renderCoreHook(useActiveMinistry, { services: { ministryChoice } });

    await waitFor(() => expect(result.current.active?.ministry.kind).toBe('personal'));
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

describe('the personal space', () => {
  it('is shown with the catalog name, whatever the server stored', async () => {
    const { result } = await renderCoreHook(() => ({ mine: useActiveMinistry(), api: useApi() }), {
      services: {
        messages: { ...ptBR, ministries: { ...ptBR.ministries, personalSpace: 'My space' } },
      },
    });
    await waitFor(() => expect(result.current.mine.loaded).toBe(true));

    await act(async () => {
      const space = await result.current.api.ministries.openPersonalSpace();
      result.current.mine.select(space.id);
      result.current.mine.retry();
    });

    await waitFor(() => expect(result.current.mine.active?.ministry.name).toBe('My space'));
    expect(result.current.mine.ministries[0]?.ministry.name).not.toBe('My space');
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
