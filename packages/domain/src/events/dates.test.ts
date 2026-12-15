import { describe, expect, it } from 'vitest';
import {
  checkAnotherEventDate,
  checkEventDates,
  datesOfEvent,
  EVENT_DATES_MAX,
  groupBySeries,
  relevantDate,
  seriesIdOf,
} from './dates';
import type { MinistryEvent } from './types';

const date = (id: string, startsAt: string, overrides: Partial<MinistryEvent> = {}) => ({
  id,
  seriesId: 'saturday',
  type: 'mass' as const,
  startsAt,
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  status: 'scheduled' as const,
  ...overrides,
});

/** A missa de sábado à noite, que é a mesma de domingo de manhã. */
const saturday = date('saturday', '2026-12-19T22:00:00.000Z');
const sunday = date('sunday', '2026-12-20T13:00:00.000Z');
const rehearsal = date('rehearsal', '2026-12-18T22:00:00.000Z', { seriesId: 'rehearsal' });

describe('seriesIdOf', () => {
  it('is the same for every date of an event', () => {
    expect([saturday, sunday].map(seriesIdOf)).toEqual(['saturday', 'saturday']);
  });

  it('is the own id in answers from before events had several dates', () => {
    expect(seriesIdOf({ id: 'old' })).toBe('old');
  });
});

describe('datesOfEvent', () => {
  it('lists the dates of the same event from the first to the last', () => {
    expect(datesOfEvent([sunday, rehearsal, saturday], sunday)).toEqual([saturday, sunday]);
  });

  it('has only the event itself when it does not repeat or the list has not arrived', () => {
    expect(datesOfEvent([rehearsal, saturday, sunday], rehearsal)).toEqual([rehearsal]);
    expect(datesOfEvent([], sunday)).toEqual([sunday]);
  });

  it('prefers the event given to an older copy of it in the list', () => {
    const cancelled = { ...sunday, status: 'cancelled' as const };

    expect(datesOfEvent([saturday, sunday], cancelled)).toEqual([saturday, cancelled]);
  });
});

describe('groupBySeries', () => {
  it('puts the dates of each event together, in the order events first appear', () => {
    const groups = groupBySeries([rehearsal, saturday, { ...rehearsal, id: 'x' }, sunday]);

    expect(groups).toEqual([
      [rehearsal, { ...rehearsal, id: 'x' }],
      [saturday, sunday],
    ]);
  });
});

describe('relevantDate', () => {
  const at = (instant: string, dates = [saturday, sunday]) =>
    relevantDate(dates, new Date(instant))?.id;

  it('is the next date, or the one happening now', () => {
    expect(at('2026-12-18T12:00:00.000Z')).toBe('saturday');
    expect(at('2026-12-19T23:00:00.000Z')).toBe('saturday');
  });

  it('moves on once the first date is over', () => {
    const finished = { ...saturday, finishedAt: '2026-12-19T23:10:00.000Z' };

    expect(at('2026-12-20T09:00:00.000Z', [finished, sunday])).toBe('sunday');
  });

  it('does not let a date nobody finished hide the one that started after it', () => {
    expect(at('2026-12-20T13:30:00.000Z')).toBe('sunday');
  });

  it('is the last one when every date is over', () => {
    const over = [saturday, sunday].map((day) => ({ ...day, finishedAt: '2026-12-21T00:00:00Z' }));

    expect(at('2026-12-22T12:00:00.000Z', over)).toBe('sunday');
  });

  it('is none without dates', () => {
    expect(at('2026-12-22T12:00:00.000Z', [])).toBeUndefined();
  });
});

describe('checkEventDates', () => {
  it('accepts different starts, even on the same day', () => {
    expect(checkEventDates(['2026-12-20T13:00:00.000Z', '2026-12-20T22:00:00.000Z'])).toBeNull();
  });

  it('refuses the same instant twice, however it is written', () => {
    expect(checkEventDates(['2026-12-20T13:00:00.000Z', '2026-12-20T10:00:00-03:00'])).toBe(
      'duplicate-event-date',
    );
  });

  it('limits how many dates an event has', () => {
    const days = Array.from({ length: EVENT_DATES_MAX + 1 }, (_, day) =>
      new Date(Date.UTC(2026, 0, 1 + day)).toISOString(),
    );

    expect(checkEventDates(days.slice(0, EVENT_DATES_MAX))).toBeNull();
    expect(checkEventDates(days)).toBe('too-many-event-dates');
  });
});

describe('checkAnotherEventDate', () => {
  it('compares the date with the others of the event', () => {
    expect(checkAnotherEventDate([saturday, sunday], '2026-12-27T13:00:00.000Z')).toBeNull();
    expect(checkAnotherEventDate([saturday, sunday], sunday.startsAt)).toBe('duplicate-event-date');
  });

  it('lets a cancelled date be added again, because cancelling cannot be undone', () => {
    const cancelled = { ...sunday, status: 'cancelled' as const };

    expect(checkAnotherEventDate([saturday, cancelled], sunday.startsAt)).toBeNull();
  });
});
