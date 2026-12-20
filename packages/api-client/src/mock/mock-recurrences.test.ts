import type { MinistryEvent, SetlistItem } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CreateRecurrenceInput } from '../ports';
import { createMockApiClient, type MockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { ministries, events, users } = MOCK_IDS;
let mock: MockApiClient;

/** Uma quarta-feira ao meio-dia em Brasília: a primeira sexta é 01/01/2027. */
const NOW = new Date('2026-12-30T15:00:00.000Z');
let now = NOW;

beforeEach(async () => {
  now = NOW;
  mock = createMockApiClient({ latencyMs: 0, now: () => now });
  await mock.controls.signInAs(users.ana);
});

const fridays: CreateRecurrenceInput = {
  ministryId: ministries.parish,
  type: 'mass',
  title: 'Missa de sexta',
  location: 'Igreja matriz (fictícia)',
  timezone: 'America/Sao_Paulo',
  startTime: '17:00',
  rule: {
    startsOn: '2027-01-01',
    pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
    end: { kind: 'never' },
  },
};

const api = () => mock.client;
const occurrencesOf = async (recurrenceId: string) =>
  (await api().events.list(ministries.parish)).filter((e) => e.recurrenceId === recurrenceId);

async function someItems(): Promise<readonly SetlistItem[]> {
  return (await api().setlists.get(events.sundayMass)).published?.items ?? [];
}

function nth(occurrences: readonly MinistryEvent[], index: number): MinistryEvent {
  const occurrence = occurrences[index];
  if (!occurrence) throw new Error(`Missing occurrence ${index}`);
  return occurrence;
}

describe('demo recurring events', () => {
  it('creates the occurrences of the next 90 days, each with a setlist of its own', async () => {
    const { recurrence, firstOccurrence } = await api().recurrences.create(fridays);
    const occurrences = await occurrencesOf(recurrence.id);

    expect(recurrence).toMatchObject({ ...fridays, endedAt: null, version: 1 });
    expect(firstOccurrence).toMatchObject({
      recurrenceId: recurrence.id,
      recurrenceDate: '2027-01-01',
      seriesId: firstOccurrence.id,
      startsAt: '2027-01-01T20:00:00.000Z',
      title: 'Missa de sexta',
      status: 'scheduled',
    });
    expect(occurrences).toHaveLength(13);
    expect(occurrences.at(-1)?.startsAt).toBe('2027-03-26T20:00:00.000Z');
    await api().setlists.saveDraft(nth(occurrences, 1).id, { items: await someItems() }, 1);
    expect((await api().setlists.get(nth(occurrences, 0).id)).draft.items).toEqual([]);
    await expect(api().recurrences.list(ministries.parish)).resolves.toEqual([recurrence]);
    await expect(api().recurrences.get(recurrence.id)).resolves.toEqual(recurrence);
  });

  it('lets only who manages events create one, of a type that repeats, with a valid rule', async () => {
    await expect(api().recurrences.create({ ...fridays, type: 'retreat' })).rejects.toMatchObject({
      kind: 'validation',
      message: 'event-type-not-recurring',
    });
    const never = { ...fridays.rule, end: { kind: 'until', until: '2027-01-02' } } as const;
    await expect(
      api().recurrences.create({
        ...fridays,
        rule: { ...never, pattern: { frequency: 'weekly', interval: 1, weekdays: [1] } },
      }),
    ).rejects.toMatchObject({ kind: 'validation', message: 'recurrence-without-occurrences' });
    await expect(
      api().recurrences.create({
        ...fridays,
        rule: { ...fridays.rule, pattern: { frequency: 'daily', interval: 0 } },
      }),
    ).rejects.toMatchObject({ kind: 'validation', message: 'invalid-recurrence' });

    await mock.controls.signInAs(users.bruno);
    await expect(api().recurrences.create(fridays)).rejects.toMatchObject({ kind: 'forbidden' });
    expect(await api().recurrences.list(ministries.parish)).toEqual([]);
  });

  it('changes the time of the following occurrences and keeps them', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const before = await occurrencesOf(recurrence.id);

    const { recurrence: next, releasedCount } = await api().recurrences.change(
      recurrence.id,
      { ...fridays, ...fridays.rule, fromDate: '2027-01-15', startTime: '19:00' },
      recurrence.version,
    );
    const after = await occurrencesOf(next.id);

    expect(releasedCount).toBe(0);
    expect(after.map(({ id }) => id)).toEqual(before.slice(2).map(({ id }) => id));
    expect(nth(after, 0).startsAt).toBe('2027-01-15T22:00:00.000Z');
    expect(await occurrencesOf(recurrence.id)).toHaveLength(2);
    await expect(api().recurrences.get(recurrence.id)).resolves.toMatchObject({
      endedAt: NOW.toISOString(),
      rule: { end: { kind: 'until', until: '2027-01-14' } },
    });
  });

  it('removes the untouched occurrences that leave the rule and frees the prepared ones', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const occurrences = await occurrencesOf(recurrence.id);
    await api().setlists.saveDraft(nth(occurrences, 3).id, { items: await someItems() }, 1);
    const edited = nth(occurrences, 4);
    await api().events.update(edited.id, { ...edited, title: 'Missa da padroeira' }, 1);

    const { recurrence: sundays, releasedCount } = await api().recurrences.change(
      recurrence.id,
      {
        ...fridays,
        fromDate: '2027-01-15',
        pattern: { frequency: 'weekly', interval: 1, weekdays: [0] },
        end: { kind: 'never' },
      },
      recurrence.version,
    );
    const ids = (await api().events.list(ministries.parish)).map(({ id }) => id);

    expect(releasedCount).toBe(2);
    expect(ids).toContain(nth(occurrences, 3).id);
    expect(ids).not.toContain(nth(occurrences, 5).id);
    await expect(api().events.get(edited.id)).resolves.toMatchObject({
      recurrenceId: null,
      recurrenceDate: null,
    });
    expect(nth(await occurrencesOf(sundays.id), 0).startsAt).toBe('2027-01-17T20:00:00.000Z');
  });

  it('keeps the date the rule gave an occurrence moved on its own', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const friday = nth(await occurrencesOf(recurrence.id), 2);

    const saturday = await api().events.update(
      friday.id,
      { ...friday, startsAt: '2027-01-16T20:00:00.000Z' },
      1,
    );

    expect(saturday).toMatchObject({
      startsAt: '2027-01-16T20:00:00.000Z',
      recurrenceDate: '2027-01-15',
    });
  });

  it('keeps one event on the day of an occurrence that has already started', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const today = nth(await occurrencesOf(recurrence.id), 0);
    // 18h da primeira sexta: a missa das 17h já começou, e a regra nova é às 19h.
    now = new Date('2027-01-01T21:00:00.000Z');

    const { recurrence: next } = await api().recurrences.change(
      recurrence.id,
      { ...fridays, ...fridays.rule, fromDate: '2027-01-01', startTime: '19:00' },
      recurrence.version,
    );

    const onTheDay = (await api().events.list(ministries.parish)).filter(
      (event) => event.recurrenceDate === '2027-01-01',
    );
    expect(onTheDay).toEqual([
      expect.objectContaining({ id: today.id, startsAt: today.startsAt, recurrenceId: next.id }),
    ]);
  });

  it('keeps an occurrence edited apart out of the changes of the rule', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const edited = nth(await occurrencesOf(recurrence.id), 2);
    await api().events.update(edited.id, { ...edited, title: 'Missa da padroeira' }, 1);

    const { recurrence: next } = await api().recurrences.change(
      recurrence.id,
      { ...fridays, ...fridays.rule, fromDate: '2027-01-15', title: 'Missa das 17h' },
      recurrence.version,
    );

    const kept = nth(await occurrencesOf(next.id), 0);
    expect(kept).toMatchObject({ id: edited.id, title: 'Missa da padroeira' });
    expect(nth(await occurrencesOf(next.id), 1).title).toBe('Missa das 17h');
  });

  it('lets an occurrence saved without changes follow the changes of the rule (DEM-088)', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const saved = nth(await occurrencesOf(recurrence.id), 2);
    await api().events.update(saved.id, saved, saved.version);

    const { recurrence: next } = await api().recurrences.change(
      recurrence.id,
      { ...fridays, ...fridays.rule, fromDate: '2027-01-15', title: 'Missa das 17h' },
      recurrence.version,
    );

    expect(nth(await occurrencesOf(next.id), 0)).toMatchObject({
      id: saved.id,
      title: 'Missa das 17h',
    });
  });

  it('ends the repetition and refuses a stale, past or second change', async () => {
    const { recurrence } = await api().recurrences.create(fridays);
    const change = { ...fridays, ...fridays.rule, fromDate: '2027-01-15' };

    await expect(api().recurrences.change(recurrence.id, change, 9)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'stale-recurrence',
    });
    await expect(
      api().recurrences.end(recurrence.id, '2026-12-29', recurrence.version),
    ).rejects.toMatchObject({ kind: 'validation', message: 'recurrence-change-in-past' });
    const { recurrence: ended } = await api().recurrences.end(
      recurrence.id,
      '2027-01-15',
      recurrence.version,
    );

    expect(await occurrencesOf(recurrence.id)).toHaveLength(2);
    expect(await api().recurrences.list(ministries.parish)).toEqual([]);
    await expect(
      api().recurrences.end(recurrence.id, '2027-01-22', ended.version),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'recurrence-ended' });
  });

  it('does not give an occurrence other dates nor move it to another ministry', async () => {
    const { firstOccurrence } = await api().recurrences.create(fridays);
    const date = { startsAt: '2027-01-02T20:00:00.000Z', endDate: null, endTime: null };

    await expect(api().events.addDate(firstOccurrence.id, date)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'recurring-event',
    });
    await expect(
      api().events.transfer(firstOccurrence.id, ministries.youth, firstOccurrence.version),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'recurring-event' });
  });
});
