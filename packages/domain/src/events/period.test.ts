import { describe, expect, it } from 'vitest';
import { checkEventPeriod, eventCoversDate, isEventUpcoming } from './period';

/** Sexta 11/12/2026 às 19h em São Paulo. */
const retreat = {
  type: 'retreat',
  startsAt: '2026-12-11T22:00:00.000Z',
  timezone: 'America/Sao_Paulo',
  endDate: '2026-12-13',
} as const;

const mass = { ...retreat, type: 'mass', endDate: null } as const;

describe('checkEventPeriod', () => {
  it('accepts a retreat that ends on the day it starts or later', () => {
    expect(checkEventPeriod(retreat)).toBeNull();
    expect(checkEventPeriod({ ...retreat, endDate: '2026-12-11' })).toBeNull();
  });

  it('requires the end date of a retreat', () => {
    expect(checkEventPeriod({ ...retreat, endDate: null })).toBe('end-date-required');
  });

  it('refuses a retreat that ends before it starts', () => {
    expect(checkEventPeriod({ ...retreat, endDate: '2026-12-10' })).toBe('end-before-start');
  });

  it('compares with the local start day, not the UTC one', () => {
    // 11/12 às 23h em São Paulo já é dia 12 em UTC.
    const late = { ...retreat, startsAt: '2026-12-12T02:00:00.000Z', endDate: '2026-12-11' };

    expect(checkEventPeriod(late)).toBeNull();
  });

  it('keeps masses and rehearsals on a single day', () => {
    expect(checkEventPeriod(mass)).toBeNull();
    expect(checkEventPeriod({ ...mass, endDate: '2026-12-12' })).toBe('end-date-not-allowed');
  });
});

describe('eventCoversDate', () => {
  it('covers every day of a retreat', () => {
    const covered = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'].filter(
      (date) => eventCoversDate(retreat, date),
    );

    expect(covered).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
  });

  it('covers only the local day of a mass', () => {
    expect(eventCoversDate(mass, '2026-12-11')).toBe(true);
    expect(eventCoversDate(mass, '2026-12-12')).toBe(false);
  });
});

describe('isEventUpcoming', () => {
  it('keeps a retreat upcoming until its last local day is over', () => {
    expect(isEventUpcoming(retreat, new Date('2026-12-14T02:59:00.000Z'))).toBe(true);
    expect(isEventUpcoming(retreat, new Date('2026-12-14T03:00:00.000Z'))).toBe(false);
  });

  it('drops a mass once it has started', () => {
    expect(isEventUpcoming(mass, new Date('2026-12-11T21:59:00.000Z'))).toBe(true);
    expect(isEventUpcoming(mass, new Date('2026-12-11T22:01:00.000Z'))).toBe(false);
  });
});
