import { describe, expect, it } from 'vitest';
import { checkEventFinish, checkEventPeriod, eventCoversDate, eventPhase } from './period';

/** Sexta 11/12/2026 às 19h em São Paulo. */
const retreat = {
  type: 'retreat',
  startsAt: '2026-12-11T22:00:00.000Z',
  timezone: 'America/Sao_Paulo',
  endDate: '2026-12-13',
  endTime: '16:00',
} as const;

const mass = { ...retreat, type: 'mass', endDate: null, endTime: null } as const;

describe('checkEventPeriod', () => {
  it('accepts a retreat that ends on the day it starts or later', () => {
    expect(checkEventPeriod(retreat)).toBeNull();
    const oneDay = { ...retreat, endDate: '2026-12-11', endTime: '22:00' };

    expect(checkEventPeriod(oneDay)).toBeNull();
  });

  it('requires the end date of a retreat', () => {
    expect(checkEventPeriod({ ...retreat, endDate: null })).toBe('end-date-required');
  });

  it('refuses a retreat that ends before it starts', () => {
    expect(checkEventPeriod({ ...retreat, endDate: '2026-12-10' })).toBe('end-before-start');
  });

  it('compares with the local start day, not the UTC one', () => {
    // 11/12 às 23h em São Paulo já é dia 12 em UTC.
    const late = {
      ...retreat,
      startsAt: '2026-12-12T02:00:00.000Z',
      endDate: '2026-12-11',
      endTime: '23:30',
    };

    expect(checkEventPeriod(late)).toBeNull();
  });

  it('accepts a retreat saved without an end time', () => {
    expect(checkEventPeriod({ ...retreat, endTime: null })).toBeNull();
  });

  it('refuses a retreat of one day that ends before or when it starts', () => {
    const oneDay = { ...retreat, endDate: '2026-12-11' };

    expect(checkEventPeriod({ ...oneDay, endTime: '19:00' })).toBe('end-before-start');
    expect(checkEventPeriod({ ...oneDay, endTime: '18:00' })).toBe('end-before-start');
    expect(checkEventPeriod({ ...oneDay, endTime: '19:01' })).toBeNull();
  });

  it('gives an end time only to retreats', () => {
    expect(checkEventPeriod({ ...mass, endTime: '21:00' })).toBe('end-time-not-allowed');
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

describe('eventPhase', () => {
  /** Missa de 11/12/2026 às 19h em São Paulo (22h UTC). */
  const phaseAt = (instant: string, event: object = {}) =>
    eventPhase({ ...mass, status: 'scheduled', ...event }, new Date(instant));

  it('keeps an event upcoming until it starts', () => {
    expect(phaseAt('2026-12-11T21:59:59.000Z')).toBe('upcoming');
  });

  it('keeps an event nobody finished in progress until its local day is over', () => {
    expect(phaseAt('2026-12-11T22:00:00.000Z')).toBe('in-progress');
    // Meia-noite em São Paulo é 3h UTC.
    expect(phaseAt('2026-12-12T02:59:00.000Z')).toBe('in-progress');
    expect(phaseAt('2026-12-12T03:00:00.000Z')).toBe('past');
    expect(phaseAt('2026-12-20T22:00:00.000Z')).toBe('past');
  });

  it('turns the day in the time zone of the event', () => {
    // Meia-noite em Rio Branco é 5h UTC.
    const acre = { timezone: 'America/Rio_Branco' };

    expect(phaseAt('2026-12-12T04:59:00.000Z', acre)).toBe('in-progress');
    expect(phaseAt('2026-12-12T05:00:00.000Z', acre)).toBe('past');
  });

  it('does not end at midnight a mass that started late: it has four hours', () => {
    // Das 23h de 24/12 em São Paulo (2h UTC) às 3h (6h UTC).
    const christmas = { startsAt: '2026-12-25T02:00:00.000Z' };

    expect(phaseAt('2026-12-25T03:30:00.000Z', christmas)).toBe('in-progress');
    expect(phaseAt('2026-12-25T05:59:00.000Z', christmas)).toBe('in-progress');
    expect(phaseAt('2026-12-25T06:00:00.000Z', christmas)).toBe('past');
  });

  it('puts an event back in progress when it is moved to a later day', () => {
    const moved = { startsAt: '2026-12-18T22:00:00.000Z' };

    expect(phaseAt('2026-12-18T22:30:00.000Z', moved)).toBe('in-progress');
  });

  it('moves a finished event to the past', () => {
    const finishedAt = '2026-12-12T00:30:00.000Z';

    expect(phaseAt('2026-12-12T00:29:00.000Z', { finishedAt: null })).toBe('in-progress');
    expect(phaseAt('2026-12-12T00:31:00.000Z', { finishedAt })).toBe('past');
  });

  it('ignores a finish that happened before the event start', () => {
    // O evento foi remarcado para depois do término gravado.
    const finishedAt = '2026-12-11T20:00:00.000Z';

    expect(phaseAt('2026-12-11T22:30:00.000Z', { finishedAt })).toBe('in-progress');
  });

  it('has a retreat in progress from its start until its local end time', () => {
    // Termina domingo, 13/12, às 16h em São Paulo (19h UTC).
    expect(phaseAt('2026-12-11T21:00:00.000Z', retreat)).toBe('upcoming');
    expect(phaseAt('2026-12-13T15:00:00.000Z', retreat)).toBe('in-progress');
    expect(phaseAt('2026-12-13T18:59:00.000Z', retreat)).toBe('in-progress');
    expect(phaseAt('2026-12-13T19:00:00.000Z', retreat)).toBe('past');
  });

  it('has a retreat without an end time in progress until its last local day is over', () => {
    const open = { ...retreat, endTime: null };

    expect(phaseAt('2026-12-14T02:59:00.000Z', open)).toBe('in-progress');
    expect(phaseAt('2026-12-14T03:00:00.000Z', open)).toBe('past');
  });

  it('never has a cancelled event in progress', () => {
    expect(phaseAt('2026-12-11T22:30:00.000Z', { status: 'cancelled' })).toBe('past');
    // O retiro cancelado continua à vista entre os próximos até o fim do período.
    expect(phaseAt('2026-12-12T15:00:00.000Z', { ...retreat, status: 'cancelled' })).toBe(
      'upcoming',
    );
  });
});

describe('checkEventFinish', () => {
  const scheduledMass = { ...mass, status: 'scheduled' } as const;
  const afterStart = new Date('2026-12-11T22:30:00.000Z');

  it('lets a started event of one day be finished', () => {
    expect(checkEventFinish(scheduledMass, afterStart)).toBeNull();
    expect(checkEventFinish(scheduledMass, new Date('2026-12-11T22:00:00.000Z'))).toBeNull();
  });

  it('refuses to finish an event that has not started', () => {
    expect(checkEventFinish(scheduledMass, new Date('2026-12-11T21:59:00.000Z'))).toBe(
      'event-not-started',
    );
  });

  it('refuses a retreat, which has its own end', () => {
    expect(checkEventFinish({ ...retreat, status: 'scheduled' }, afterStart)).toBe(
      'event-finish-not-allowed',
    );
  });

  it('refuses a cancelled event', () => {
    expect(checkEventFinish({ ...scheduledMass, status: 'cancelled' }, afterStart)).toBe(
      'event-finish-not-allowed',
    );
  });
});
