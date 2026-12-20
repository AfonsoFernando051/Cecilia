/**
 * As datas que a repetição gera no banco, com o relógio da API parado num dia escolhido: meses
 * curtos, ano bissexto, virada de ano, fusos, horário de verão, fim e a rotina (BR42, ADR-043).
 */
import { localDateOf, type MinistryEvent, type RecurrenceRule } from '@missa/domain';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EventRecurrences } from '../src/events/application/recurrences';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';
import { recurrenceFixtures, recurringMass } from './recurrence-fixtures';

let api: Harness;
const { account, createMinistry } = ministryFixtures(() => api);
const { created, occurrencesOf, recurrencesOf, setClock, routine } = recurrenceFixtures(() => api);

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await api?.stop();
});

const FRIDAY = 5;
const SUNDAY = 0;
const never = { kind: 'never' } as const;

async function coordination() {
  const admin = await account();
  const ministry = await createMinistry(admin.token);
  return { admin, ministry };
}

/** Cria a repetição e devolve as ocorrências gravadas, em ordem de data. */
async function generated(rule: RecurrenceRule, extra: Record<string, unknown> = {}) {
  const { admin, ministry } = await coordination();
  const { recurrence } = await created(admin.token, ministry.id, recurringMass(rule, extra));
  const occurrences = async () =>
    (await occurrencesOf(admin.token, ministry.id, recurrence.id)).sort((a, b) =>
      (a.recurrenceDate ?? '').localeCompare(b.recurrenceDate ?? ''),
    );
  return { admin, ministry, recurrence, occurrences, dates: datesOf(await occurrences()) };
}

const datesOf = (events: readonly MinistryEvent[]) => events.map((event) => event.recurrenceDate);

describe('the dates of the occurrences', () => {
  it('skips the months without the 31st', async () => {
    setClock('2027-01-15T12:00:00.000Z');

    const { dates } = await generated({
      startsOn: '2027-01-15',
      pattern: { frequency: 'monthly-day', interval: 1, monthDay: 31 },
      end: never,
    });

    expect(dates).toEqual(['2027-01-31', '2027-03-31']);
  });

  it('has the 29th of february in a leap year', async () => {
    setClock('2028-01-02T12:00:00.000Z');

    const { dates } = await generated({
      startsOn: '2028-01-02',
      pattern: { frequency: 'monthly-day', interval: 1, monthDay: 29 },
      end: never,
    });

    expect(dates).toEqual(['2028-01-29', '2028-02-29', '2028-03-29']);
  });

  it('goes on across the turn of the year, every friday up to 90 days ahead', async () => {
    setClock('2027-12-10T12:00:00.000Z');

    const { dates } = await generated({
      startsOn: '2027-12-10',
      pattern: { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      end: never,
    });

    expect(dates.slice(0, 5)).toEqual([
      '2027-12-10',
      '2027-12-17',
      '2027-12-24',
      '2027-12-31',
      '2028-01-07',
    ]);
    expect(dates.at(-1)).toBe('2028-03-03');
    expect(dates).toHaveLength(13);
  });

  it.each([
    ['first', 1, ['2027-01-03', '2027-02-07', '2027-03-07']],
    ['second', 2, ['2027-01-10', '2027-02-14', '2027-03-14']],
    ['third', 3, ['2027-01-17', '2027-02-21', '2027-03-21']],
    ['fourth', 4, ['2027-01-24', '2027-02-28', '2027-03-28']],
    ['last', -1, ['2027-01-31', '2027-02-28', '2027-03-28']],
  ] as const)('repeats on the %s sunday of the month', async (_position, monthWeek, expected) => {
    setClock('2027-01-01T12:00:00.000Z');

    const { dates } = await generated({
      startsOn: '2027-01-01',
      pattern: { frequency: 'monthly-weekday', interval: 1, monthWeek, weekday: SUNDAY },
      end: never,
    });

    expect(dates).toEqual(expected);
  });

  it('repeats on two days of the week, and keeps both in the rule', async () => {
    setClock('2027-01-01T12:00:00.000Z');

    const { recurrence, dates } = await generated({
      startsOn: '2027-01-01',
      pattern: { frequency: 'weekly', interval: 1, weekdays: [SUNDAY, FRIDAY] },
      end: { kind: 'count', count: 5 },
    });

    expect(recurrence.rule.pattern).toMatchObject({ weekdays: [SUNDAY, FRIDAY] });
    expect(dates).toEqual(['2027-01-01', '2027-01-03', '2027-01-08', '2027-01-10', '2027-01-15']);
  });

  it('repeats on the same day every three months', async () => {
    setClock('2027-01-01T12:00:00.000Z');

    const { dates } = await generated({
      startsOn: '2027-01-01',
      pattern: { frequency: 'monthly-day', interval: 3, monthDay: 1 },
      end: { kind: 'until', until: '2027-04-01' },
    });

    expect(dates).toEqual(['2027-01-01', '2027-04-01']);
  });

  it('repeats every other friday', async () => {
    setClock('2027-01-01T12:00:00.000Z');

    const { dates } = await generated({
      startsOn: '2027-01-01',
      pattern: { frequency: 'weekly', interval: 2, weekdays: [FRIDAY] },
      end: never,
    });

    expect(dates).toEqual([
      '2027-01-01',
      '2027-01-15',
      '2027-01-29',
      '2027-02-12',
      '2027-02-26',
      '2027-03-12',
      '2027-03-26',
    ]);
  });

  it('creates at most 91 occurrences of a daily rule, from today to the horizon', async () => {
    setClock('2027-01-01T05:00:00.000Z');

    const { dates } = await generated(
      { startsOn: '2027-01-01', pattern: { frequency: 'daily', interval: 1 }, end: never },
      { startTime: '08:00' },
    );

    expect(dates).toHaveLength(91);
    expect([dates[0], dates.at(-1)]).toEqual(['2027-01-01', '2027-04-01']);
  });
});

describe('the end of a recurrence', () => {
  const fridays = { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] } as const;

  it('stops on the last date and leaves the active ones when it is over', async () => {
    setClock('2027-01-01T12:00:00.000Z');
    const { admin, ministry, recurrence, dates } = await generated({
      startsOn: '2027-01-01',
      pattern: fridays,
      end: { kind: 'until', until: '2027-01-20' },
    });
    expect(dates).toEqual(['2027-01-01', '2027-01-08', '2027-01-15']);

    setClock('2027-01-16T12:00:00.000Z');
    expect((await routine(recurrence.id)).failures).toEqual([]);

    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([]);
  });

  it('stops after the number of times', async () => {
    setClock('2027-01-01T12:00:00.000Z');
    const { admin, ministry, recurrence, dates, occurrences } = await generated({
      startsOn: '2027-01-01',
      pattern: fridays,
      end: { kind: 'count', count: 3 },
    });
    expect(dates).toEqual(['2027-01-01', '2027-01-08', '2027-01-15']);

    setClock('2027-02-01T12:00:00.000Z');
    await routine(recurrence.id);

    expect(datesOf(await occurrences())).toEqual(dates);
    expect(await recurrencesOf(admin.token, ministry.id)).toEqual([]);
  });

  it('never stops without an end: the routine adds the dates that enter the 90 days', async () => {
    setClock('2027-01-01T12:00:00.000Z');
    const { recurrence, dates, occurrences } = await generated({
      startsOn: '2027-01-01',
      pattern: fridays,
      end: never,
    });
    expect(dates.at(-1)).toBe('2027-03-26');

    setClock('2027-06-01T12:00:00.000Z');
    await routine(recurrence.id);

    expect(datesOf(await occurrences()).at(-1)).toBe('2027-08-27');
  });
});

describe('the occurrences beyond the 90 days', () => {
  it('creates only the next one of a yearly rule, and the following after it passes', async () => {
    setClock('2027-01-01T12:00:00.000Z');
    const { recurrence, dates, occurrences } = await generated({
      startsOn: '2027-12-25',
      pattern: { frequency: 'yearly', interval: 1 },
      end: never,
    });
    expect(dates).toEqual(['2027-12-25']);

    setClock('2027-12-26T12:00:00.000Z');
    await routine(recurrence.id);

    expect(datesOf(await occurrences())).toEqual(['2027-12-25', '2028-12-25']);
  });

  it('keeps a rule every eleven years alive after the first date (DEM-089)', async () => {
    setClock('2026-12-31T12:00:00.000Z');
    const { admin, ministry, recurrence, dates, occurrences } = await generated({
      startsOn: '2027-01-01',
      pattern: { frequency: 'yearly', interval: 11 },
      end: never,
    });
    expect(dates).toEqual(['2027-01-01']);

    setClock('2027-01-02T12:00:00.000Z');
    await routine(recurrence.id);

    expect(datesOf(await occurrences())).toEqual(['2027-01-01', '2038-01-01']);
    expect((await recurrencesOf(admin.token, ministry.id)).map(({ id }) => id)).toEqual([
      recurrence.id,
    ]);
  });
});

describe('the time zone of the recurrence', () => {
  it('gives each occurrence the date and the time of its own time zone, not the server one', async () => {
    // Quinta-feira, 23h30 em UTC e 20h30 no servidor, já é sexta-feira em Tóquio.
    setClock('2027-01-07T23:30:00.000Z');

    const { occurrences } = await generated(
      {
        startsOn: '2027-01-08',
        pattern: { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
        end: never,
      },
      { timezone: 'Asia/Tokyo', startTime: '09:00' },
    );

    const [first] = await occurrences();
    expect(first).toMatchObject({
      recurrenceDate: '2027-01-08',
      startsAt: '2027-01-08T00:00:00.000Z',
      timezone: 'Asia/Tokyo',
    });
  });

  it('keeps the local time when daylight saving time starts', async () => {
    setClock('2027-03-01T12:00:00.000Z');

    const { occurrences } = await generated(
      {
        startsOn: '2027-03-07',
        pattern: { frequency: 'weekly', interval: 1, weekdays: [SUNDAY] },
        end: never,
      },
      { timezone: 'America/New_York', startTime: '17:00' },
    );

    expect((await occurrences()).slice(0, 2).map(({ startsAt }) => startsAt)).toEqual([
      '2027-03-07T22:00:00.000Z',
      '2027-03-14T21:00:00.000Z',
    ]);
  });

  it('keeps an occurrence on its date when daylight saving skips its time (DEM-087)', async () => {
    setClock('2027-09-01T12:00:00.000Z');

    const { occurrences } = await generated(
      { startsOn: '2027-09-04', pattern: { frequency: 'daily', interval: 1 }, end: never },
      { timezone: 'America/Santiago', startTime: '00:30' },
    );

    const first = (await occurrences()).slice(0, 3);
    // No dia 5 o relógio salta da meia-noite para 1h: 00:30 não existe, e vale 01:30.
    expect(first.map(({ recurrenceDate, startsAt }) => [recurrenceDate, startsAt])).toEqual([
      ['2027-09-04', '2027-09-04T04:30:00.000Z'],
      ['2027-09-05', '2027-09-05T04:30:00.000Z'],
      ['2027-09-06', '2027-09-06T03:30:00.000Z'],
    ]);
    expect(localDateOf(first[1]?.startsAt ?? '', 'America/Santiago')).toBe('2027-09-05');
  });
});

describe('the routine', () => {
  it('creates each date once, even when it runs twice at the same time and once more', async () => {
    setClock('2027-01-01T12:00:00.000Z');
    const { recurrence, occurrences } = await generated({
      startsOn: '2027-01-01',
      pattern: { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      end: never,
    });
    setClock('2027-02-15T12:00:00.000Z');
    await api.database.query('UPDATE event_recurrences SET generated_until = NULL WHERE id = $1', [
      recurrence.id,
    ]);
    const generation = api.get(EventRecurrences);

    const rounds = await Promise.all([generation.generateDue(), generation.generateDue()]);
    await routine(recurrence.id);

    expect(rounds.map(({ failures }) => failures)).toEqual([[], []]);
    const dates = datesOf(await occurrences());
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates.at(-1)).toBe('2027-05-14');
  });
});
