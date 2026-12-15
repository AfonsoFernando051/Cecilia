import { MOCK_IDS } from '@missa/api-client/mock';
import type { MinistryEvent } from '@missa/domain';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { weekendMass } from '../test/weekend-mass';
import { useEvent } from './queries';
import { useEventDates } from './use-event-dates';

const { events } = MOCK_IDS;

const datesOf = (event: MinistryEvent | undefined) => {
  if (!event) throw new Error('Missing event');
  return renderCoreHook(() => useEventDates(event));
};

describe('useEventDates', () => {
  it('finds the other dates of the event, in order, from any of them', async () => {
    const dates: MinistryEvent[] = [];
    const { result } = await renderCoreHook(() => useEventDates(dates[1] as MinistryEvent), {
      setup: async (mock) => {
        dates.push(...(await weekendMass(mock)));
      },
    });

    await waitFor(() => expect(result.current.dates).toEqual(dates));
    expect(result.current.repeats).toBe(true);
  });

  it('says that an event of one date does not repeat', async () => {
    const opened = await renderCoreHook(() => useEvent(events.sundayMass));
    await waitFor(() => expect(opened.result.current.data).toBeDefined());

    const { result } = await datesOf(opened.result.current.data);

    expect(result.current.dates.map(({ id }) => id)).toEqual([events.sundayMass]);
    expect(result.current.repeats).toBe(false);
  });

  it('shows a cancelled date, which no longer shares anything', async () => {
    const dates: MinistryEvent[] = [];
    const { result } = await renderCoreHook(() => useEventDates(dates[0] as MinistryEvent), {
      setup: async (mock) => {
        dates.push(...(await weekendMass(mock)));
        await mock.client.events.cancel(dates[1]?.id ?? '');
      },
    });

    await waitFor(() => expect(result.current.dates).toHaveLength(2));
    expect(result.current.dates[1]?.status).toBe('cancelled');
    expect(result.current.repeats).toBe(false);
  });
});
