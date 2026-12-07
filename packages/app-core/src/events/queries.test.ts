import { MOCK_IDS } from '@missa/api-client/mock';
import { waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useEvent, useLiturgicalDay, useMinistryEvents, useUpcomingEvents } from './queries';

const { events, ministries } = MOCK_IDS;

describe('event queries', () => {
  it('lists upcoming events of a ministry using the injected clock', async () => {
    const { result } = await renderCoreHook(() => {
      const list = useMinistryEvents(ministries.parish);
      return useUpcomingEvents(list.data);
    });

    await waitFor(() => expect(result.current.length).toBe(4));
  });

  it('keeps a retreat in progress among the upcoming events', async () => {
    // O relógio do teste marca 30/11/2026.
    const retreat = {
      id: 'retreat-1',
      ministryId: ministries.parish,
      type: 'retreat',
      title: 'Retiro',
      startsAt: '2026-11-28T22:00:00.000Z',
      endDate: '2026-12-01',
      timezone: 'America/Sao_Paulo',
      location: 'Casa',
      status: 'scheduled',
      version: 1,
    } as const;

    const { result } = await renderCoreHook(() => useUpcomingEvents([retreat]));

    expect(result.current).toEqual([retreat]);
  });

  it('waits for a ministry and a date before querying', async () => {
    const { result } = await renderCoreHook(() => ({
      list: useMinistryEvents(undefined),
      day: useLiturgicalDay(null),
    }));

    expect(result.current.list.fetchStatus).toBe('idle');
    expect(result.current.day.fetchStatus).toBe('idle');
  });

  it('has no liturgical day, without asking, outside the computed years', async () => {
    const { result } = await renderCoreHook(() => useLiturgicalDay('0002-05-01'), {
      setup: (mock) => {
        mock.client.liturgy.day = () => Promise.reject(new Error('não deveria perguntar'));
      },
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it('loads one event and its liturgical day', async () => {
    const { result } = await renderCoreHook(() => ({
      event: useEvent(events.sundayMass),
      day: useLiturgicalDay('2026-12-06'),
    }));

    await waitFor(() => expect(result.current.event.data?.title).toBe('Missa das 10h'));
    await waitFor(() => expect(result.current.day.data?.season).toBe('advent'));
  });
});
