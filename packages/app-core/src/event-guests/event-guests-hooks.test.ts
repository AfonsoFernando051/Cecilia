import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '../session/session';
import { renderCoreHook } from '../test/render-core-hook';
import { useEventInvitation } from './use-event-invitation';
import { useCanInviteTo, useEventSharing } from './use-event-sharing';
import { useGuestEvents, useLeaveEvent } from './use-guest-events';

const { events, users } = MOCK_IDS;

/** Um convite da Carla para a missa jovem, de que Bruno não participa. */
async function invitation({ client, controls }: MockApiClient) {
  await controls.signInAs(users.carla);
  const { code } = await client.guests.createLink(events.youthMass);
  await controls.signInAs(users.bruno);
  return code;
}

describe('useEventSharing (BR62)', () => {
  it('creates one link on opening, keeps it, and starts over after stopping', async () => {
    let event = {} as Awaited<ReturnType<MockApiClient['client']['events']['get']>>;
    const { result, mock } = await renderCoreHook(
      () => ({ sharing: useEventSharing(event), canInvite: useCanInviteTo(event) }),
      {
        userId: users.ana,
        setup: async ({ client }) => {
          event = await client.events.get(events.sundayMass);
        },
      },
    );
    expect(result.current.canInvite).toBe(true);
    expect((await mock.client.guests.of(events.sundayMass)).activeLinks).toBe(0);

    act(() => result.current.sharing.open());
    await waitFor(() => expect(result.current.sharing.code).not.toBeNull());
    act(() => result.current.sharing.open());
    await waitFor(() => expect(result.current.sharing.activeLinks).toBe(1));

    await act(() => result.current.sharing.stopLinks());
    expect(result.current.sharing.code).toBeNull();
    expect((await mock.client.guests.of(events.sundayMass)).activeLinks).toBe(0);
  });
});

describe('useEventInvitation (BR62)', () => {
  it('shows the event and enters it only when accepted; leaving takes it off the list', async () => {
    let code = '';
    const onAccepted = vi.fn();
    const onLeft = vi.fn();
    const { result, mock } = await renderCoreHook(
      () => ({
        invitation: useEventInvitation(code, onAccepted),
        mine: useGuestEvents(),
        leaving: useLeaveEvent(events.youthMass, onLeft),
        user: useSession().user,
      }),
      {
        userId: users.bruno,
        setup: async (mock) => {
          code = await invitation(mock);
        },
      },
    );
    await waitFor(() => expect(result.current.invitation.preview?.event.title).toBe('Missa jovem'));
    await waitFor(() => expect(result.current.user).not.toBeNull());
    expect(await mock.client.guests.mine()).toEqual([]);

    act(() => result.current.invitation.accept());

    await waitFor(() => expect(onAccepted).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.mine.events).toHaveLength(1));
    expect(result.current.mine.hostOf(events.youthMass)?.name).toBeTruthy();

    act(() => result.current.leaving.mutate());

    await waitFor(() => expect(onLeft).toHaveBeenCalledOnce());
    expect(await mock.client.guests.mine()).toEqual([]);
    await waitFor(() => expect(result.current.mine.events).toEqual([]));
  });

  it('explains an incomplete link and one that no longer opens', async () => {
    const incomplete = await renderCoreHook(() => useEventInvitation(null, vi.fn()), {
      userId: users.bruno,
    });
    expect(incomplete.result.current.error).toMatch(/incompleto/);

    const stopped = await renderCoreHook(() => useEventInvitation('x'.repeat(32), vi.fn()), {
      userId: users.bruno,
    });
    await waitFor(() => expect(stopped.result.current.error).toMatch(/não abre mais/));
  });
});
