import { describe, expect, it } from 'vitest';
import { checkRehearsalConversion } from './conversion';
import type { MinistryEvent } from './types';

const rehearsal: MinistryEvent = {
  id: 'e1',
  ministryId: 'm1',
  type: 'rehearsal',
  title: 'Ensaio de exemplo',
  startsAt: '2027-01-08T22:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Salão (fictício)',
  status: 'scheduled',
  finishedAt: null,
  recurrenceId: null,
  version: 1,
};
const before = new Date('2027-01-08T21:59:59.000Z');
const atStart = new Date(rehearsal.startsAt);

describe('turning a rehearsal into the event it prepares (BR77)', () => {
  it('is for a rehearsal with a single date, that has not started', () => {
    expect(checkRehearsalConversion(rehearsal, 1, before)).toBeNull();
  });

  it('refuses another type of event', () => {
    expect(checkRehearsalConversion({ ...rehearsal, type: 'mass' }, 1, before)).toBe(
      'not-a-rehearsal',
    );
  });

  it('refuses an occurrence of a repetition', () => {
    expect(checkRehearsalConversion({ ...rehearsal, recurrenceId: 'r1' }, 1, before)).toBe(
      'rehearsal-repeats',
    );
  });

  it('refuses a rehearsal with several dates', () => {
    expect(checkRehearsalConversion(rehearsal, 2, before)).toBe('rehearsal-has-dates');
  });

  it('refuses a rehearsal from the moment it starts', () => {
    expect(checkRehearsalConversion(rehearsal, 1, atStart)).toBe('rehearsal-started');
  });
});
