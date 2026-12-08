import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { eventFormValuesOf, newEventValues } from './event-draft';
import { useMinistryEvents } from './queries';
import { useEventSubmission } from './use-event-submission';

const { events, ministries } = MOCK_IDS;
const filled = {
  ...newEventValues('2026-12-20'),
  title: 'Missa de teste',
  time: '19:00',
  location: 'Igreja',
};

/** Como o servidor simulado entrega a missa de domingo. */
const sundayMass = {
  id: events.sundayMass,
  ministryId: ministries.parish,
  type: 'mass',
  title: 'Missa das 10h',
  startsAt: '2026-12-06T13:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Igreja',
  status: 'scheduled',
  version: 1,
} as const;

describe('useEventSubmission', () => {
  it('creates an event converting local time and refreshes the list', async () => {
    const { result } = await renderCoreHook(() => ({
      list: useMinistryEvents(ministries.parish),
      form: useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    }));
    await waitFor(() => expect(result.current.list.data).toBeDefined());

    const saved = await act(() => result.current.form.submit(filled));

    expect(saved?.startsAt).toBe('2026-12-20T22:00:00.000Z');
    await waitFor(() =>
      expect(result.current.list.data?.some((event) => event.id === saved?.id)).toBe(true),
    );
  });

  it('creates a retreat with its end date and time', async () => {
    const { result } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );

    const saved = await act(() =>
      result.current.submit({
        ...filled,
        type: 'retreat',
        endDate: '2026-12-22',
        endTime: '16:00',
      }),
    );

    expect(saved).toMatchObject({ type: 'retreat', endDate: '2026-12-22', endTime: '16:00' });
  });

  it('drops an end typed before switching back to a mass', async () => {
    const { result } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );

    const saved = await act(() =>
      result.current.submit({ ...filled, endDate: '2026-12-22', endTime: '16:00' }),
    );

    expect(saved).toMatchObject({ type: 'mass', endDate: null, endTime: null });
  });

  it('explains missing fields without calling the server', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );
    const before = await mock.client.events.list(ministries.parish);

    const saved = await act(() => result.current.submit(newEventValues()));

    expect(saved).toBeNull();
    expect(result.current.errors.title).toBe('Informe o título.');
    expect(result.current.errors.date).toBe('Informe a data.');
    expect(await mock.client.events.list(ministries.parish)).toEqual(before);
  });

  it('updates an existing event from the version it was opened with', async () => {
    const { result } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'existing', event: sundayMass }),
    );

    const saved = await act(() =>
      result.current.submit({ ...eventFormValuesOf(sundayMass), location: 'Capela' }),
    );

    expect(saved).toMatchObject({
      location: 'Capela',
      version: 2,
      startsAt: sundayMass.startsAt,
    });
  });

  it('reports a conflict and lets the user try again', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'existing', event: { ...sundayMass, version: 99 } }),
    );

    const saved = await act(() => result.current.submit(filled));

    expect(saved).toBeNull();
    expect(result.current.failure).toMatchObject({ kind: 'conflict' });
    expect(result.current.pending).toBe(false);
    expect((await mock.client.events.get(events.sundayMass)).title).toBe('Missa das 10h');
  });
});
