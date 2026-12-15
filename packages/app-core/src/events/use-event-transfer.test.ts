import type { MinistryEvent } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { weekendMass } from '../test/weekend-mass';
import { useEvent } from './queries';
import { useEventTransfer } from './use-event-transfer';

describe('useEventTransfer', () => {
  it('refreshes the other dates of the event, which move together (BR39)', async () => {
    const dates: MinistryEvent[] = [];
    let destination = '';
    const { result } = await renderCoreHook(
      () => ({
        other: useEvent(dates[1]?.id ?? ''),
        transfer: useEventTransfer(dates[0] as MinistryEvent),
      }),
      {
        setup: async (mock) => {
          dates.push(...(await weekendMass(mock)));
          destination = (await mock.client.ministries.create({ name: 'Coro de destino' })).id;
        },
      },
    );
    await waitFor(() => expect(result.current.other.data).toBeDefined());
    await waitFor(() =>
      expect(result.current.transfer.destinations.map(({ id }) => id)).toContain(destination),
    );

    await act(() => result.current.transfer.mutation.mutateAsync(destination));

    await waitFor(() => expect(result.current.other.data?.ministryId).toBe(destination));
  });
});
