import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useGuestSetlists } from '../downloads/use-published-setlists';
import { renderCoreHook } from '../test/render-core-hook';
import { useEventsToPlay } from './use-events-to-play';

const { events, ministries, users } = MOCK_IDS;

/** O Bruno, da paróquia, aceita tocar na missa do coral jovem, de que não participa. */
async function acceptYouthMass({ client, controls }: MockApiClient) {
  await controls.signInAs(users.carla);
  const { code } = await client.guests.createLink(events.youthMass);
  await controls.signInAs(users.bruno);
  await client.guests.accept(code);
}

describe('useEventsToPlay (BR62)', () => {
  it('joins the events of the ministry and those played as a guest, in order', async () => {
    const { result } = await renderCoreHook(() => useEventsToPlay(ministries.parish), {
      userId: users.bruno,
      setup: acceptYouthMass,
    });
    await waitFor(() => expect(result.current.hostOf(events.youthMass)).not.toBeNull());
    await waitFor(() => expect(result.current.ministryEvents.length).toBeGreaterThan(0));

    const starts = result.current.events.map(({ startsAt }) => startsAt);
    expect(starts).toEqual([...starts].sort());
    expect(result.current.events.map(({ id }) => id)).toContain(events.youthMass);
    expect(result.current.ministryEvents.map(({ id }) => id)).not.toContain(events.youthMass);
    expect(result.current.hostOf(events.sundayMass)).toBeNull();
  });

  it('shows once an event that is already in the ministry in use', async () => {
    const { result } = await renderCoreHook(() => useEventsToPlay(ministries.youth), {
      userId: users.bruno,
      setup: async (mock) => {
        await acceptYouthMass(mock);
        const [guest] = await mock.client.guests.mine();
        if (!guest) throw new Error('missing guest event');
        mock.client.events.list = async () => [guest.event];
      },
    });
    await waitFor(() => expect(result.current.ministryEvents).toHaveLength(1));
    await waitFor(() => expect(result.current.hostOf(events.youthMass)).not.toBeNull());

    expect(result.current.events).toHaveLength(1);
  });
});

describe('useGuestSetlists (BR62)', () => {
  it('lists the published setlists of the events played as a guest', async () => {
    const { result } = await renderCoreHook(() => useGuestSetlists(), {
      userId: users.bruno,
      setup: acceptYouthMass,
    });
    await waitFor(() => expect(result.current.setlists).toHaveLength(1));

    expect(result.current.isPending).toBe(false);
    expect(result.current.setlists[0]).toMatchObject({
      setlistId: events.youthMass,
      event: { title: 'Missa jovem' },
      otherDates: 0,
    });
  });
});
