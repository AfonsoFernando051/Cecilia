import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import type { EventRecurrence, MinistryEvent } from '@missa/domain';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useMinistryEvents } from './queries';
import { useMinistryRecurrences, useRecurrence } from './recurrences';
import { recurrenceChangeValuesOf, useRecurrenceChange } from './use-recurrence-change';
import { useEventTransfer } from './use-event-transfer';

const { ministries } = MOCK_IDS;

/** O relógio do teste marca segunda, 30/11/2026: a primeira sexta é 04/12. */
async function fridays(mock: MockApiClient) {
  const { recurrence } = await mock.client.recurrences.create({
    ministryId: ministries.parish,
    type: 'mass',
    title: 'Missa de sexta',
    location: 'Igreja matriz (fictícia)',
    timezone: 'America/Sao_Paulo',
    startTime: '17:00',
    rule: {
      startsOn: '2026-12-04',
      pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
      end: { kind: 'never' },
    },
  });
  const occurrences = (await mock.client.events.list(ministries.parish)).filter(
    (event) => event.recurrenceId === recurrence.id,
  );
  return { recurrence, occurrences };
}

/** A ocorrência escolhida, que o teste pode mexer antes de abrir a tela. */
type Prepare = (mock: MockApiClient, picked: MinistryEvent) => Promise<MinistryEvent>;

async function renderChange(pick = 2, prepare?: Prepare) {
  let recurrence = {} as EventRecurrence;
  let occurrence = {} as MinistryEvent;
  const rendered = await renderCoreHook(
    () => ({
      list: useMinistryEvents(ministries.parish),
      recurrences: useMinistryRecurrences(ministries.parish),
      change: useRecurrenceChange(occurrence, recurrence),
    }),
    {
      setup: async (mock) => {
        const created = await fridays(mock);
        recurrence = created.recurrence;
        occurrence = created.occurrences[pick] as MinistryEvent;
        if (prepare) occurrence = await prepare(mock, occurrence);
      },
    },
  );
  await waitFor(() => expect(rendered.result.current.list.data).toBeDefined());
  await waitFor(() => expect(rendered.result.current.recurrences.data).toHaveLength(1));
  return { ...rendered, recurrence, occurrence };
}

describe('useRecurrenceChange', () => {
  it('starts from the rule, on the date of the opened occurrence', async () => {
    const { result, recurrence } = await renderChange();

    expect(result.current.change.fromDate).toBe('2026-12-18');
    expect(recurrenceChangeValuesOf(recurrence, '2026-12-18')).toMatchObject({
      title: 'Missa de sexta',
      time: '17:00',
      location: 'Igreja matriz (fictícia)',
      timezone: 'America/Sao_Paulo',
      repeat: { choice: 'weekly' },
    });
  });

  it('starts from the date the rule gave an occurrence moved on its own', async () => {
    // A sexta 18/12 passou para o sábado 19/12 só nesta data.
    const { result } = await renderChange(2, (mock, friday) =>
      mock.client.events.update(
        friday.id,
        { ...friday, startsAt: '2026-12-19T20:00:00.000Z' },
        friday.version,
      ),
    );

    expect(result.current.change.fromDate).toBe('2026-12-18');
  });

  it('changes this and the following occurrences and keeps the opened one (BR43)', async () => {
    const { result, recurrence, occurrence } = await renderChange();
    const values = { ...recurrenceChangeValuesOf(recurrence, '2026-12-18'), time: '19:00' };

    const changed = await act(() => result.current.change.change(values));

    expect(changed).toMatchObject({ kept: { id: occurrence.id }, releasedCount: 0 });
    expect(changed?.kept?.startsAt).toBe('2026-12-18T22:00:00.000Z');
    await waitFor(() => expect(result.current.recurrences.data?.[0]?.startTime).toBe('19:00'));
    await waitFor(() =>
      expect(result.current.list.data?.find(({ id }) => id === occurrence.id)?.startsAt).toBe(
        '2026-12-18T22:00:00.000Z',
      ),
    );
  });

  it('says when the opened occurrence left the repetition', async () => {
    const { result, recurrence } = await renderChange();
    const values = recurrenceChangeValuesOf(recurrence, '2026-12-18');
    const sundays = {
      ...values,
      repeat: { ...values.repeat, choice: 'custom', frequency: 'weekly', weekdays: [0] },
    } as const;

    await expect(act(() => result.current.change.change(sundays))).resolves.toEqual({
      kept: null,
      releasedCount: 0,
    });
  });

  it('ends the repetition from the opened occurrence', async () => {
    const { result, occurrence } = await renderChange();

    const ended = await act(() => result.current.change.end());

    expect(ended).toEqual({ kept: null, releasedCount: 0 });
    await waitFor(() => expect(result.current.recurrences.data).toEqual([]));
    await waitFor(() =>
      expect(result.current.list.data?.some(({ id }) => id === occurrence.id)).toBe(false),
    );
  });

  it('explains what is missing without calling the server', async () => {
    const { result, recurrence, mock } = await renderChange();
    const values = { ...recurrenceChangeValuesOf(recurrence, '2026-12-18'), title: ' ' };

    await expect(act(() => result.current.change.change(values))).resolves.toBeNull();

    expect(result.current.change.errors).toEqual({ title: 'Informe o título.' });
    expect(await mock.client.recurrences.get(recurrence.id)).toEqual(recurrence);
  });

  it('reports a change made somewhere else', async () => {
    const { result, recurrence, mock } = await renderChange();
    await mock.client.recurrences.end(recurrence.id, '2027-01-01', recurrence.version);

    await expect(act(() => result.current.change.end())).resolves.toBeNull();

    expect(result.current.change.failure).toMatchObject({
      kind: 'conflict',
      message: 'recurrence-ended',
    });
  });
});

describe('an occurrence of a repetition', () => {
  it('reads the repetition it came from', async () => {
    let recurrenceId = '';
    const { result } = await renderCoreHook(() => useRecurrence(recurrenceId), {
      setup: async (mock) => {
        recurrenceId = (await fridays(mock)).recurrence.id;
      },
    });

    await waitFor(() => expect(result.current.data?.id).toBe(recurrenceId));
  });

  it('does not move to another ministry (BR43)', async () => {
    let occurrence = {} as MinistryEvent;
    let standalone = {} as MinistryEvent;
    const { result } = await renderCoreHook(
      () => ({
        occurrence: useEventTransfer(occurrence),
        standalone: useEventTransfer(standalone),
      }),
      {
        setup: async (mock) => {
          await mock.client.ministries.create({ name: 'Coro de destino' });
          occurrence = (await fridays(mock)).occurrences[0] as MinistryEvent;
          standalone = await mock.client.events.create({
            ...occurrence,
            ministryId: ministries.parish,
          });
        },
      },
    );

    await waitFor(() => expect(result.current.standalone.destinations).not.toEqual([]));
    expect(result.current.occurrence.destinations).toEqual([]);
  });
});
