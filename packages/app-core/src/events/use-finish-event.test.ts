import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import type { MinistryEvent } from '@missa/domain';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { renderWrapper, TEST_NOW } from '../test/wrapper';
import { useEvent, useMinistryEvents } from './queries';
import { useFinishEvent } from './use-finish-event';

const { events, ministries } = MOCK_IDS;

/** O relógio do teste marca 30/11/2026 às 12h UTC. */
const massAt = (startsAt: string) => ({
  ministryId: ministries.parish,
  type: 'mass' as const,
  title: 'Missa',
  startsAt,
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Igreja matriz (fictícia)',
});

describe('useFinishEvent', () => {
  it('finishes an event in progress and records it in the cache', async () => {
    const mock = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    const started = await mock.client.events.create(massAt('2026-11-30T10:00:00.000Z'));
    const { result } = renderHook(
      () => {
        const event = useEvent(started.id);
        const list = useMinistryEvents(ministries.parish);
        return { event, list, finishing: useFinishEvent(event.data ?? started) };
      },
      { wrapper: renderWrapper(mock, {}) },
    );
    await waitFor(() => expect(result.current.list.data).toBeDefined());
    expect(result.current.finishing.canFinish).toBe(true);

    await act(() => result.current.finishing.finish());

    await waitFor(() => expect(result.current.event.data?.finishedAt).toEqual(expect.any(String)));
    expect(result.current.finishing.canFinish).toBe(false);
    await waitFor(() =>
      expect(result.current.list.data?.find((e) => e.id === started.id)?.finishedAt).toEqual(
        expect.any(String),
      ),
    );
  });

  it('does not offer finishing before the event starts, to a retreat or to a cancelled event', async () => {
    const mass = (overrides: Partial<MinistryEvent>): MinistryEvent => ({
      id: events.sundayMass,
      ...massAt('2026-11-30T10:00:00.000Z'),
      status: 'scheduled',
      version: 1,
      ...overrides,
    });
    const { result } = await renderCoreHook(() => ({
      upcoming: useFinishEvent(mass({ startsAt: '2026-11-30T13:00:00.000Z' })),
      retreat: useFinishEvent(mass({ type: 'retreat', endDate: '2026-12-01' })),
      cancelled: useFinishEvent(mass({ status: 'cancelled' })),
    }));

    expect(result.current.upcoming.canFinish).toBe(false);
    expect(result.current.retreat.canFinish).toBe(false);
    expect(result.current.cancelled.canFinish).toBe(false);
  });
});
