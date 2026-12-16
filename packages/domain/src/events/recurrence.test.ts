import { describe, expect, it } from 'vitest';
import {
  checkRecurrenceRule,
  continuingFrom,
  endingBefore,
  generationHorizon,
  isRecurringEventType,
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
});

describe('isRecurringEventType', () => {
  it('repeats the one-day events with their own setlist', () => {
    expect(isRecurringEventType('mass')).toBe(true);
    expect(isRecurringEventType('rehearsal')).toBe(true);
    expect(isRecurringEventType('praise-adoration')).toBe(true);
    expect(isRecurringEventType('fellowship')).toBe(true);
  });

  it('does not repeat the retreat nor the novena', () => {
    expect(isRecurringEventType('retreat')).toBe(false);
    expect(isRecurringEventType('novena')).toBe(false);
  });
});

describe('generationHorizon', () => {
  it('is 90 days after today in the time zone of the rule', () => {
    const lateFriday = new Date('2027-01-02T01:00:00.000Z');

    expect(generationHorizon('America/Sao_Paulo', lateFriday)).toBe('2027-04-01');
    expect(generationHorizon('UTC', lateFriday)).toBe('2027-04-02');
  });
});
