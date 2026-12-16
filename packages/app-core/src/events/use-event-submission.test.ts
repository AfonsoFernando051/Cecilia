import { MOCK_IDS } from '@missa/api-client/mock';
import type { MinistryEvent } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { weekendMass } from '../test/weekend-mass';
import { eventFormValuesOf, newEventValues } from './event-draft';
import { useEvent, useMinistryEvents } from './queries';
import { customRepeat, NO_REPEAT } from './repeat-choice';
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

  it('creates every date of the event together, in its time zone (BR39)', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );
    const otherDates = [{ date: '2026-12-21', time: '10:00', endDate: '2026-12-23', endTime: '' }];

    const saved = await act(() =>
      result.current.submit({ ...filled, timezone: 'America/Manaus', otherDates }),
    );

    const dates = (await mock.client.events.list(ministries.parish)).filter(
      (event) => event.seriesId === saved?.id,
    );
    expect(dates.map(({ startsAt, endDate }) => [startsAt, endDate])).toEqual([
      ['2026-12-20T23:00:00.000Z', null],
      ['2026-12-21T14:00:00.000Z', null],
    ]);
  });

  it('creates a repetition and answers with its first occurrence (BR42)', async () => {
    const { result, mock } = await renderCoreHook(() => ({
      list: useMinistryEvents(ministries.parish),
      form: useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    }));
    await waitFor(() => expect(result.current.list.data).toBeDefined());

    const saved = await act(() =>
      result.current.form.submit({ ...filled, repeat: { ...NO_REPEAT, choice: 'weekly' } }),
    );

    expect(saved).toMatchObject({ startsAt: '2026-12-20T22:00:00.000Z', title: 'Missa de teste' });
    const [recurrence] = await mock.client.recurrences.list(ministries.parish);
    expect(recurrence).toMatchObject({
      id: saved?.recurrenceId,
      startTime: '19:00',
      timezone: 'America/Sao_Paulo',
      rule: {
        startsOn: '2026-12-20',
        pattern: { frequency: 'weekly', interval: 1, weekdays: [0] },
        end: { kind: 'never' },
      },
    });
    await waitFor(() =>
      expect(
        result.current.list.data?.filter((event) => event.recurrenceId === recurrence?.id).length,
      ).toBeGreaterThan(10),
    );
  });

  it('does not repeat a retreat, and a repetition has no other dates', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );
    const weekly = { ...NO_REPEAT, choice: 'weekly' } as const;
    const otherDates = [{ date: '2026-12-21', time: '10:00', endDate: '', endTime: '' }];

    const retreat = await act(() =>
      result.current.submit({
        ...filled,
        type: 'retreat',
        endDate: '2026-12-22',
        endTime: '16:00',
        repeat: weekly,
      }),
    );
    const repeated = await act(() =>
      result.current.submit({ ...filled, repeat: weekly, otherDates }),
    );

    expect(retreat?.recurrenceId).toBeNull();
    expect(repeated?.recurrenceId).toEqual(expect.any(String));
    const dates = (await mock.client.events.list(ministries.parish)).filter(
      (event) => event.seriesId === repeated?.id,
    );
    expect(dates).toHaveLength(1);
  });

  it('explains what is missing in a custom repetition without calling the server', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );
    const repeat = { ...customRepeat(filled.date), weekdays: [] };

    const saved = await act(() => result.current.submit({ ...filled, repeat }));

    expect(saved).toBeNull();
    expect(result.current.errors).toEqual({ repeat: { weekdays: 'Escolha ao menos um dia.' } });
    expect(await mock.client.recurrences.list(ministries.parish)).toEqual([]);
  });

  it('creates nothing while one of the dates is incomplete', async () => {
    const { result, mock } = await renderCoreHook(() =>
      useEventSubmission({ kind: 'new', ministryId: ministries.parish }),
    );
    const before = await mock.client.events.list(ministries.parish);
    const otherDates = [{ date: '', time: '10:00', endDate: '', endTime: '' }];

    const saved = await act(() => result.current.submit({ ...filled, otherDates }));

    expect(saved).toBeNull();
    expect(result.current.errors).toEqual({
      otherDates: new Map([[otherDates[0], { date: 'Informe a data.' }]]),
    });
    expect(await mock.client.events.list(ministries.parish)).toEqual(before);
  });

  it('refreshes the other dates of the event, which get the new title', async () => {
    const dates: MinistryEvent[] = [];
    const { result } = await renderCoreHook(
      () => ({
        other: useEvent(dates[1]?.id ?? ''),
        form: useEventSubmission({ kind: 'existing', event: dates[0] ?? sundayMass }),
      }),
      {
        setup: async (mock) => {
          dates.push(...(await weekendMass(mock)));
        },
      },
    );
    await waitFor(() => expect(result.current.other.data?.title).toBe('Missa do 4º Domingo'));

    await act(() =>
      result.current.form.submit({
        ...eventFormValuesOf(dates[0] ?? sundayMass),
        title: 'Missa da Vigília',
      }),
    );

    await waitFor(() => expect(result.current.other.data?.title).toBe('Missa da Vigília'));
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
