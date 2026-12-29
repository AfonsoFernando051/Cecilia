import { describe, expect, it } from 'vitest';
import { localDateOf } from './local-time';
import {
  checkRecurrenceRule,
  continuingFrom,
  endingBefore,
  generationHorizon,
  isRecurringEventType,
  detachesFromRule,
  occurrenceDates,
  occurrencesDue,
  type RecurrenceRule,
} from './recurrence';

const FRIDAY = 5;
const SUNDAY = 0;
const SATURDAY = 6;
const WEDNESDAY = 3;

const never = { kind: 'never' } as const;

function rule(pattern: RecurrenceRule['pattern'], extra: Partial<RecurrenceRule> = {}) {
  return { startsOn: '2027-01-01', pattern, end: never, ...extra } satisfies RecurrenceRule;
}

describe('occurrenceDates', () => {
  it('repeats every friday from the first date', () => {
    const fridays = rule({ frequency: 'weekly', interval: 1, weekdays: [FRIDAY] });

    expect(occurrenceDates(fridays, '2027-01-01', '2027-01-31')).toEqual([
      '2027-01-01',
      '2027-01-08',
      '2027-01-15',
      '2027-01-22',
      '2027-01-29',
    ]);
  });

  it('leaves out the first date when it is not one of the chosen weekdays', () => {
    const sundays = rule({ frequency: 'weekly', interval: 1, weekdays: [SUNDAY] });

    expect(occurrenceDates(sundays, '2027-01-01', '2027-01-10')).toEqual([
      '2027-01-03',
      '2027-01-10',
    ]);
  });

  it('repeats on several weekdays of every other week, counting weeks from sunday', () => {
    const weekends = rule(
      { frequency: 'weekly', interval: 2, weekdays: [SUNDAY, SATURDAY] },
      { startsOn: '2027-01-02' },
    );

    expect(occurrenceDates(weekends, '2027-01-01', '2027-01-31')).toEqual([
      '2027-01-02',
      '2027-01-10',
      '2027-01-16',
      '2027-01-24',
      '2027-01-30',
    ]);
  });

  it('repeats every n days', () => {
    const everyThreeDays = rule({ frequency: 'daily', interval: 3 });

    expect(occurrenceDates(everyThreeDays, '2027-01-01', '2027-01-10')).toEqual([
      '2027-01-01',
      '2027-01-04',
      '2027-01-07',
      '2027-01-10',
    ]);
  });

  it('repeats on the first sunday of every month', () => {
    const firstSundays = rule({
      frequency: 'monthly-weekday',
      interval: 1,
      monthWeek: 1,
      weekday: SUNDAY,
    });

    expect(occurrenceDates(firstSundays, '2027-01-01', '2027-04-30')).toEqual([
      '2027-01-03',
      '2027-02-07',
      '2027-03-07',
      '2027-04-04',
    ]);
  });

  it('repeats on the last wednesday of every other month', () => {
    const lastWednesdays = rule({
      frequency: 'monthly-weekday',
      interval: 2,
      monthWeek: -1,
      weekday: WEDNESDAY,
    });

    expect(occurrenceDates(lastWednesdays, '2027-01-01', '2027-06-30')).toEqual([
      '2027-01-27',
      '2027-03-31',
      '2027-05-26',
    ]);
  });

  it('skips the months without the chosen day', () => {
    const thirtyFirsts = rule({ frequency: 'monthly-day', interval: 1, monthDay: 31 });

    expect(occurrenceDates(thirtyFirsts, '2027-01-01', '2027-05-31')).toEqual([
      '2027-01-31',
      '2027-03-31',
      '2027-05-31',
    ]);
  });

  it('crosses the year when counting months', () => {
    const everyFiveMonths = rule(
      { frequency: 'monthly-day', interval: 5, monthDay: 15 },
      { startsOn: '2027-10-15' },
    );

    expect(occurrenceDates(everyFiveMonths, '2027-01-01', '2028-12-31')).toEqual([
      '2027-10-15',
      '2028-03-15',
      '2028-08-15',
    ]);
  });

  it('repeats every year on the day and month of the first date, skipping missing leap days', () => {
    const leapDay = rule({ frequency: 'yearly', interval: 1 }, { startsOn: '2028-02-29' });

    expect(occurrenceDates(leapDay, '2028-01-01', '2036-12-31')).toEqual([
      '2028-02-29',
      '2032-02-29',
      '2036-02-29',
    ]);
  });

  it('stops after the last date, which is included', () => {
    const untilJanuary15 = rule(
      { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      { end: { kind: 'until', until: '2027-01-15' } },
    );

    expect(occurrenceDates(untilJanuary15, '2027-01-01', '2027-12-31')).toEqual([
      '2027-01-01',
      '2027-01-08',
      '2027-01-15',
    ]);
  });

  it('counts the occurrences from the first date, even outside the range', () => {
    const fourTimes = rule(
      { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      { end: { kind: 'count', count: 4 } },
    );

    expect(occurrenceDates(fourTimes, '2027-01-10', '2027-12-31')).toEqual([
      '2027-01-15',
      '2027-01-22',
    ]);
  });
});

describe('occurrenceDates on the edges of the calendar', () => {
  it('goes from the end of february to march, in a common and in a leap year', () => {
    const daily = rule({ frequency: 'daily', interval: 1 }, { startsOn: '2027-02-27' });

    expect(occurrenceDates(daily, '2027-02-27', '2027-03-02')).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
      '2027-03-02',
    ]);
    expect(occurrenceDates(daily, '2028-02-27', '2028-03-01')).toEqual([
      '2028-02-27',
      '2028-02-28',
      '2028-02-29',
      '2028-03-01',
    ]);
  });

  it('crosses the year every other day and every friday', () => {
    const everyOtherDay = rule({ frequency: 'daily', interval: 2 }, { startsOn: '2027-12-28' });
    const fridays = rule(
      { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      { startsOn: '2027-12-17' },
    );

    expect(occurrenceDates(everyOtherDay, '2027-12-28', '2028-01-03')).toEqual([
      '2027-12-28',
      '2027-12-30',
      '2028-01-01',
      '2028-01-03',
    ]);
    expect(occurrenceDates(fridays, '2027-12-17', '2028-01-07')).toEqual([
      '2027-12-17',
      '2027-12-24',
      '2027-12-31',
      '2028-01-07',
    ]);
  });

  it('keeps every other week across the year', () => {
    const everyOtherFriday = rule(
      { frequency: 'weekly', interval: 2, weekdays: [FRIDAY] },
      { startsOn: '2027-12-24' },
    );

    expect(occurrenceDates(everyOtherFriday, '2027-12-01', '2028-01-31')).toEqual([
      '2027-12-24',
      '2028-01-07',
      '2028-01-21',
    ]);
  });

  it('has the 29th in february only in a leap year', () => {
    const twentyNinths = rule(
      { frequency: 'monthly-day', interval: 1, monthDay: 29 },
      { startsOn: '2027-01-29' },
    );

    expect(occurrenceDates(twentyNinths, '2027-02-01', '2027-03-31')).toEqual(['2027-03-29']);
    expect(occurrenceDates(twentyNinths, '2028-02-01', '2028-03-31')).toEqual([
      '2028-02-29',
      '2028-03-29',
    ]);
  });

  it('never has the 30th in february, and has it in the months of 30 days', () => {
    const thirtieths = rule({ frequency: 'monthly-day', interval: 1, monthDay: 30 });

    expect(occurrenceDates(thirtieths, '2028-01-01', '2028-04-30')).toEqual([
      '2028-01-30',
      '2028-03-30',
      '2028-04-30',
    ]);
  });

  it('skips the months of 30 days when the day is the 31st', () => {
    const thirtyFirsts = rule({ frequency: 'monthly-day', interval: 1, monthDay: 31 });

    expect(occurrenceDates(thirtyFirsts, '2027-04-01', '2027-09-30')).toEqual([
      '2027-05-31',
      '2027-07-31',
      '2027-08-31',
    ]);
  });

  it('repeats on the last sunday, which may be the fourth or the fifth', () => {
    const lastSundays = rule({
      frequency: 'monthly-weekday',
      interval: 1,
      monthWeek: -1,
      weekday: SUNDAY,
    });

    expect(occurrenceDates(lastSundays, '2027-01-01', '2027-04-30')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-28',
      '2027-04-25',
    ]);
  });

  it('takes the fourth sunday, and not the fifth, when asked for the fourth', () => {
    const fourthSundays = rule({
      frequency: 'monthly-weekday',
      interval: 1,
      monthWeek: 4,
      weekday: SUNDAY,
    });

    expect(occurrenceDates(fourthSundays, '2027-01-01', '2027-02-28')).toEqual([
      '2027-01-24',
      '2027-02-28',
    ]);
  });

  it('takes the first day of the month when it is the first sunday', () => {
    const firstSundays = rule(
      { frequency: 'monthly-weekday', interval: 1, monthWeek: 1, weekday: SUNDAY },
      { startsOn: '2028-09-01' },
    );

    expect(occurrenceDates(firstSundays, '2028-09-01', '2028-12-31')).toEqual([
      '2028-09-03',
      '2028-10-01',
      '2028-11-05',
      '2028-12-03',
    ]);
  });

  it('repeats every other year on the same day', () => {
    const christmas = rule({ frequency: 'yearly', interval: 2 }, { startsOn: '2027-12-25' });

    expect(occurrenceDates(christmas, '2027-01-01', '2032-12-31')).toEqual([
      '2027-12-25',
      '2029-12-25',
      '2031-12-25',
    ]);
  });

  it('counts only the dates that happen, not the skipped months', () => {
    const threeTimes = rule(
      { frequency: 'monthly-day', interval: 1, monthDay: 31 },
      { end: { kind: 'count', count: 3 } },
    );

    expect(occurrenceDates(threeTimes, '2027-01-01', '2028-12-31')).toEqual([
      '2027-01-31',
      '2027-03-31',
      '2027-05-31',
    ]);
  });

  it('stops at a last date that is not one of the occurrences', () => {
    const untilWednesday = rule(
      { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      { end: { kind: 'until', until: '2027-01-20' } },
    );

    expect(occurrenceDates(untilWednesday, '2027-01-01', '2027-12-31')).toEqual([
      '2027-01-01',
      '2027-01-08',
      '2027-01-15',
    ]);
  });

  it('does not end without an end', () => {
    const fridays = rule({ frequency: 'weekly', interval: 1, weekdays: [FRIDAY] });

    expect(occurrenceDates(fridays, '2036-12-01', '2036-12-31')).toEqual([
      '2036-12-05',
      '2036-12-12',
      '2036-12-19',
      '2036-12-26',
    ]);
  });
});

describe('checkRecurrenceRule', () => {
  const weekly = { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] } as const;

  it('accepts a valid rule', () => {
    expect(checkRecurrenceRule(rule(weekly))).toBeNull();
  });

  it.each([
    ['a first date that does not exist', rule(weekly, { startsOn: '2027-02-30' })],
    ['an interval of zero', rule({ ...weekly, interval: 0 })],
    ['an interval above 99', rule({ ...weekly, interval: 100 })],
    ['a fractional interval', rule({ ...weekly, interval: 1.5 })],
    ['a week without weekdays', rule({ ...weekly, weekdays: [] })],
    ['a repeated weekday', rule({ ...weekly, weekdays: [FRIDAY, FRIDAY] })],
    ['a weekday that does not exist', rule({ ...weekly, weekdays: [7 as 0] })],
    ['a day of the month above 31', rule({ frequency: 'monthly-day', interval: 1, monthDay: 32 })],
    [
      'a fifth week of the month',
      rule({ frequency: 'monthly-weekday', interval: 1, monthWeek: 5 as 1, weekday: SUNDAY }),
    ],
    ['a last date before the first', rule(weekly, { end: { kind: 'until', until: '2026-12-31' } })],
    ['zero occurrences', rule(weekly, { end: { kind: 'count', count: 0 } })],
    ['more than 500 occurrences', rule(weekly, { end: { kind: 'count', count: 501 } })],
  ])('refuses %s', (_, invalid) => {
    expect(checkRecurrenceRule(invalid)).toBe('invalid-recurrence');
  });

  it('refuses a rule that never happens', () => {
    const noFriday = rule(weekly, {
      startsOn: '2027-01-02',
      end: { kind: 'until', until: '2027-01-07' },
    });

    expect(checkRecurrenceRule(noFriday)).toBe('recurrence-without-occurrences');
  });
});

describe('occurrencesDue', () => {
  const fridays = {
    rule: rule({ frequency: 'weekly', interval: 1, weekdays: [FRIDAY] }),
    startTime: '17:00',
    timezone: 'America/Sao_Paulo',
  };

  it('gives the occurrences of the next 90 days that have not started, with their instants', () => {
    const due = occurrencesDue(fridays, new Date('2027-01-01T21:00:00.000Z'));

    expect(due[0]).toEqual({ date: '2027-01-08', startsAt: '2027-01-08T20:00:00.000Z' });
    expect(due.at(-1)?.date).toBe('2027-03-26');
    expect(due).toHaveLength(12);
  });

  it('keeps the occurrence of today when it has not started yet', () => {
    const due = occurrencesDue(fridays, new Date('2027-01-01T19:59:00.000Z'));

    expect(due[0]?.date).toBe('2027-01-01');
  });

  it('always gives the next occurrence, even beyond 90 days', () => {
    const yearly = { ...fridays, rule: rule({ frequency: 'yearly', interval: 1 }) };

    expect(occurrencesDue(yearly, new Date('2027-01-02T12:00:00.000Z'))).toEqual([
      { date: '2028-01-01', startsAt: '2028-01-01T20:00:00.000Z' },
    ]);
  });

  it('counts today in the time zone of the rule, not in the one of the server', () => {
    const tokyo = {
      rule: rule({ frequency: 'weekly', interval: 1, weekdays: [FRIDAY] }),
      startTime: '09:00',
      timezone: 'Asia/Tokyo',
    };
    // Quinta-feira, 23h30 em UTC, é sexta-feira, 8h30 em Tóquio.
    const thursdayInUtc = new Date('2027-01-07T23:30:00.000Z');

    expect(occurrencesDue(tokyo, thursdayInUtc)[0]).toEqual({
      date: '2027-01-08',
      startsAt: '2027-01-08T00:00:00.000Z',
    });
  });

  it('keeps the local time when daylight saving time starts and ends', () => {
    const sundays = (startsOn: string) => ({
      rule: rule({ frequency: 'weekly', interval: 1, weekdays: [SUNDAY] }, { startsOn }),
      startTime: '17:00',
      timezone: 'America/New_York',
    });

    expect(
      occurrencesDue(sundays('2027-03-07'), new Date('2027-03-01T12:00:00Z')).slice(0, 2),
    ).toEqual([
      { date: '2027-03-07', startsAt: '2027-03-07T22:00:00.000Z' },
      { date: '2027-03-14', startsAt: '2027-03-14T21:00:00.000Z' },
    ]);
    expect(
      occurrencesDue(sundays('2027-10-31'), new Date('2027-10-25T12:00:00Z')).slice(0, 2),
    ).toEqual([
      { date: '2027-10-31', startsAt: '2027-10-31T21:00:00.000Z' },
      { date: '2027-11-07', startsAt: '2027-11-07T22:00:00.000Z' },
    ]);
  });

  it('keeps each occurrence on its date when the time does not exist that day', () => {
    // Em Santiago, 5 de setembro de 2027 pula da meia-noite para a 1h (horário de verão).
    const halfPastMidnight = {
      rule: rule({ frequency: 'daily', interval: 1 }, { startsOn: '2027-09-04' }),
      startTime: '00:30',
      timezone: 'America/Santiago',
    };

    const due = occurrencesDue(halfPastMidnight, new Date('2027-09-01T12:00:00Z')).slice(0, 3);

    expect(due.map(({ startsAt }) => localDateOf(startsAt, 'America/Santiago'))).toEqual([
      '2027-09-04',
      '2027-09-05',
      '2027-09-06',
    ]);
    expect(due[1]).toEqual({ date: '2027-09-05', startsAt: '2027-09-05T04:30:00.000Z' });
  });

  it('gives the next occurrence of a rule that repeats every eleven years', () => {
    const everyElevenYears = { ...fridays, rule: rule({ frequency: 'yearly', interval: 11 }) };

    expect(occurrencesDue(everyElevenYears, new Date('2027-01-02T12:00:00.000Z'))).toEqual([
      { date: '2038-01-01', startsAt: '2038-01-01T20:00:00.000Z' },
    ]);
  });

  it('gives the next 29th of february of a rule that repeats every three years', () => {
    const leapDay = {
      ...fridays,
      rule: rule({ frequency: 'yearly', interval: 3 }, { startsOn: '2028-02-29' }),
    };

    expect(occurrencesDue(leapDay, new Date('2028-03-01T12:00:00.000Z'))).toEqual([
      { date: '2040-02-29', startsAt: '2040-02-29T20:00:00.000Z' },
    ]);
  });

  it('gives the first occurrence of a rule that starts more than ten years ahead', () => {
    const later = {
      ...fridays,
      rule: rule({ frequency: 'yearly', interval: 1 }, { startsOn: '2040-06-01' }),
    };

    expect(occurrencesDue(later, new Date('2027-01-02T12:00:00.000Z'))).toEqual([
      { date: '2040-06-01', startsAt: '2040-06-01T20:00:00.000Z' },
    ]);
  });

  it('gives nothing when the rule is over', () => {
    const over = {
      ...fridays,
      rule: rule(fridays.rule.pattern, { end: { kind: 'until', until: '2027-01-08' } }),
    };

    expect(occurrencesDue(over, new Date('2027-01-09T12:00:00.000Z'))).toEqual([]);
  });
});

describe('endingBefore', () => {
  it('ends the rule on the day before the given date', () => {
    const fridays = rule(
      { frequency: 'weekly', interval: 1, weekdays: [FRIDAY] },
      { end: { kind: 'count', count: 10 } },
    );

    const ended = endingBefore(fridays, '2027-01-15');

    expect(ended.end).toEqual({ kind: 'until', until: '2027-01-14' });
    expect(occurrenceDates(ended, '2027-01-01', '2027-12-31')).toEqual([
      '2027-01-01',
      '2027-01-08',
    ]);
  });
});

describe('continuingFrom', () => {
  const fridays = rule({ frequency: 'weekly', interval: 1, weekdays: [FRIDAY] });

  it('starts the rule on the given date', () => {
    expect(continuingFrom(fridays, '2027-01-15')).toEqual({ ...fridays, startsOn: '2027-01-15' });
  });

  it('keeps only the occurrences that were still to come', () => {
    const tenTimes = { ...fridays, end: { kind: 'count', count: 10 } } as const;

    expect(continuingFrom(tenTimes, '2027-01-15')?.end).toEqual({ kind: 'count', count: 8 });
  });

  it('gives nothing when no occurrence was left', () => {
    const twice = { ...fridays, end: { kind: 'count', count: 2 } } as const;

    expect(continuingFrom(twice, '2027-01-15')).toBeNull();
  });

  it.each([
    ['every other week', { frequency: 'weekly', interval: 2, weekdays: [SUNDAY, FRIDAY] }],
    ['every third month', { frequency: 'monthly-day', interval: 3, monthDay: 31 }],
    ['every other day', { frequency: 'daily', interval: 2 }],
  ] as const)('splits a rule of %s without moving any date', (_, pattern) => {
    const tenTimes = rule(pattern, { end: { kind: 'count', count: 10 } });
    const all = occurrenceDates(tenTimes, '2027-01-01', '2030-12-31');
    const split = all[4] ?? '';
    const rest = continuingFrom(tenTimes, split);

    const before = occurrenceDates(endingBefore(tenTimes, split), '2027-01-01', '2030-12-31');
    const after = rest ? occurrenceDates(rest, '2027-01-01', '2030-12-31') : [];

    expect([...before, ...after]).toEqual(all);
    expect(after).toHaveLength(6);
  });
});

describe('isRecurringEventType', () => {
  it('repeats the one-day events with their own setlist', () => {
    expect(isRecurringEventType('mass')).toBe(true);
    expect(isRecurringEventType('rehearsal')).toBe(true);
    expect(isRecurringEventType('praise-adoration')).toBe(true);
    expect(isRecurringEventType('fellowship')).toBe(true);
  });

  it('does not repeat the retreat, the novena nor the wedding', () => {
    expect(isRecurringEventType('retreat')).toBe(false);
    expect(isRecurringEventType('novena')).toBe(false);
    expect(isRecurringEventType('wedding')).toBe(false);
  });
});

describe('generationHorizon', () => {
  it('is 90 days after today in the time zone of the rule', () => {
    const lateFriday = new Date('2027-01-02T01:00:00.000Z');

    expect(generationHorizon('America/Sao_Paulo', lateFriday)).toBe('2027-04-01');
    expect(generationHorizon('UTC', lateFriday)).toBe('2027-04-02');
  });
});

describe('detachesFromRule', () => {
  const occurrence = {
    recurrenceId: 'recurrence-1',
    title: 'Missa de sexta',
    startsAt: '2027-01-08T20:00:00.000Z',
    timezone: 'America/Sao_Paulo',
    location: 'Matriz',
  };

  it.each([
    ['title', { title: 'Missa com o bispo' }],
    ['time', { startsAt: '2027-01-08T21:00:00.000Z' }],
    ['time zone', { timezone: 'America/Manaus' }],
    ['place', { location: 'Capela' }],
  ])('leaves the rule when the %s changes', (_, edit) => {
    expect(detachesFromRule(occurrence, { ...occurrence, ...edit })).toBe(true);
  });

  it('stays in the rule when saved without changes, even with another spelling of the instant', () => {
    expect(detachesFromRule(occurrence, { ...occurrence, startsAt: '2027-01-08T20:00:00Z' })).toBe(
      false,
    );
  });

  it('has no rule to leave in an event of its own', () => {
    expect(
      detachesFromRule({ ...occurrence, recurrenceId: null }, { ...occurrence, title: 'Outra' }),
    ).toBe(false);
  });
});
