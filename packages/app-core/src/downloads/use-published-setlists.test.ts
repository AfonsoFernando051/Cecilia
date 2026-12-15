import { MOCK_IDS } from '@missa/api-client/mock';
import type { MinistryEvent } from '@missa/domain';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { weekendMass } from '../test/weekend-mass';
import { usePublishedSetlists } from './use-published-setlists';

const { events, ministries } = MOCK_IDS;

/** O relógio do teste marca 30/11/2026 às 12h UTC. */
const open = async (now?: Date) => {
  const dates: MinistryEvent[] = [];
  const view = await renderCoreHook(() => usePublishedSetlists(ministries.parish), {
    ...(now ? { services: { clock: () => now } } : {}),
    setup: async (mock) => {
      dates.push(...(await weekendMass(mock)));
      const [first] = dates;
      const items = (await mock.client.setlists.get(events.sundayMass)).draft.items;
      await mock.client.setlists.saveDraft(first?.id ?? '', { items }, 1);
      await mock.client.setlists.publish(first?.id ?? '', 'chave');
    },
  });
  await waitFor(() => expect(view.result.current.isPending).toBe(false));
  return { dates, ...view };
};

describe('usePublishedSetlists', () => {
  it('lists only events with a publication', async () => {
    const { result } = await open();

    expect(result.current.setlists.map(({ event }) => event.title)).toEqual([
      'Missa das 10h',
      'Missa do 4º Domingo',
    ]);
    expect(result.current.setlists[0]).toMatchObject({
      setlistId: events.sundayMass,
      revision: 1,
      otherDates: 0,
    });
  });

  it('lists an event of several dates once: the copy on the device is one (BR39)', async () => {
    const { dates, result } = await open();

    expect(result.current.setlists[1]).toEqual({
      setlistId: dates[0]?.id,
      event: dates[0],
      otherDates: 1,
      revision: 1,
    });
  });

  it('shows the date that matters now', async () => {
    const { dates, result } = await open(new Date('2026-12-20T14:00:00.000Z'));

    expect(result.current.setlists[1]?.event.id).toBe(dates[1]?.id);
  });
});
