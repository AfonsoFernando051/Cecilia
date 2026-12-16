import type { EventRecurrence, MinistryEvent } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { projectedOccurrences } from './projected-occurrences';

const fridays: EventRecurrence = {
  id: 'r1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa de sexta',
  location: 'Matriz',
  timezone: 'America/Sao_Paulo',
  startTime: '17:00',
  rule: {
    startsOn: '2027-01-01',
    pattern: { frequency: 'weekly', interval: 1, weekdays: [5] },
    end: { kind: 'never' },
  },
  endedAt: null,
  version: 1,
};

const occurrence = (startsAt: string, status: MinistryEvent['status'] = 'scheduled') =>
  ({
    id: `e-${startsAt}`,
    ministryId: 'm1',
    recurrenceId: 'r1',
    type: 'mass',
    title: 'Missa de sexta',
    startsAt,
    endDate: null,
    endTime: null,
    timezone: 'America/Sao_Paulo',
    location: 'Matriz',
    status,
    version: 1,
  }) satisfies MinistryEvent;

const NOW = new Date('2027-01-06T12:00:00.000Z');

describe('projectedOccurrences', () => {
  it('foresees the dates after the 90 days that are not events yet', () => {
    // 90 dias depois de 06/01/2027 é 06/04/2027.
    const events = [occurrence('2027-04-02T20:00:00.000Z'), occurrence('2027-04-16T20:00:00.000Z')];

    expect(
      projectedOccurrences([fridays], events, { from: '2027-04-01', to: '2027-04-30' }, NOW),
    ).toEqual([
      { recurrence: fridays, date: '2027-04-09', startsAt: '2027-04-09T20:00:00.000Z' },
      { recurrence: fridays, date: '2027-04-23', startsAt: '2027-04-23T20:00:00.000Z' },
      { recurrence: fridays, date: '2027-04-30', startsAt: '2027-04-30T20:00:00.000Z' },
    ]);
  });

  it('leaves the 90 days to the events: a date moved or cancelled there does not come back', () => {
    const moved = occurrence('2027-01-09T20:00:00.000Z');
    const cancelled = occurrence('2027-01-15T20:00:00.000Z', 'cancelled');

    expect(
      projectedOccurrences(
        [fridays],
        [moved, cancelled],
        { from: '2027-01-01', to: '2027-01-31' },
        NOW,
      ),
    ).toEqual([]);
  });

  it('does not foresee the date of an occurrence moved to another day', () => {
    // A sexta 09/04, além dos 90 dias, passou para o sábado 10/04 só nesta data.
    const moved = { ...occurrence('2027-04-10T20:00:00.000Z'), recurrenceDate: '2027-04-09' };

    expect(
      projectedOccurrences([fridays], [moved], { from: '2027-04-07', to: '2027-04-12' }, NOW),
    ).toEqual([]);
  });

  it('does not foresee a repetition that ended', () => {
    const ended = { ...fridays, endedAt: '2027-01-02T10:00:00.000Z' };
    expect(
      projectedOccurrences([ended], [], { from: '2027-04-01', to: '2027-04-30' }, NOW),
    ).toEqual([]);
  });
});
