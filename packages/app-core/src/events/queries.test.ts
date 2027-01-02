import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useEvent, useLiturgicalDay, useMinistryEvents, useEventsByPhase } from './queries';

const { events, ministries } = MOCK_IDS;

/** O relógio do teste marca 30/11/2026 às 12h UTC. */
const event = (id: string, startsAt: string, overrides: object = {}) =>
  ({
    id,
    ministryId: ministries.parish,
    type: 'mass',
    title: id,
    startsAt,
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Matriz',
    status: 'scheduled',
    version: 1,
    ...overrides,
  }) as const;

afterEach(() => vi.useRealTimers());

describe('event queries', () => {
  it('lists upcoming events of a ministry using the injected clock', async () => {
    const { result } = await renderCoreHook(() => {
      const list = useMinistryEvents(ministries.parish);
      return useEventsByPhase(list.data);
    });

    await waitFor(() => expect(result.current.upcoming.length).toBe(4));
  });

  it('separates what is happening now from what is to come and what is over', async () => {
    const now = event('agora', '2026-11-30T11:00:00.000Z');
    const retreat = event('retiro', '2026-11-28T22:00:00.000Z', {
      type: 'retreat',
      endDate: '2026-12-01',
    });
    const later = event('depois', '2026-11-30T13:00:00.000Z');
    const over = event('antes', '2026-11-30T09:00:00.000Z', {
      finishedAt: '2026-11-30T10:30:00.000Z',
    });
    // Sem ninguém finalizar, a missa segue em andamento no dia dela e sai na virada (BR18).
    const unfinished = event('sem finalizar', '2026-11-30T08:00:00.000Z');
    const yesterday = event('de ontem', '2026-11-29T22:00:00.000Z');

    const { result } = await renderCoreHook(() =>
      useEventsByPhase([yesterday, over, unfinished, retreat, now, later]),
    );

    expect(result.current).toEqual({
      inProgress: [unfinished, retreat, now],
      upcoming: [later],
      past: [yesterday, over],
    });
  });

  it('moves an event to in progress while the screen stays open', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    let now = new Date('2026-11-30T12:00:00.000Z');
    const soon = event('logo', '2026-11-30T12:00:30.000Z');
    const { result } = await renderCoreHook(() => useEventsByPhase([soon]), {
      services: { clock: () => now },
    });
    expect(result.current.upcoming).toEqual([soon]);

    now = new Date('2026-11-30T12:01:00.000Z');
    await act(async () => vi.advanceTimersByTime(30_000));

    expect(result.current.inProgress).toEqual([soon]);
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
