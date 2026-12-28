import { describe, expect, it } from 'vitest';
import type { MinistryEvent } from '../events/types';
import {
  checkRosterAnswer,
  checkRosterChange,
  cleanRosterFunctions,
  ROSTER_FUNCTIONS_MAX,
  rosterAnswersExpire,
} from './roster';

const event: MinistryEvent = {
  id: 'e1',
  ministryId: 'm1',
  type: 'mass',
  title: 'Missa das 17h',
  startsAt: '2027-01-10T20:00:00.000Z',
  endDate: null,
  endTime: null,
  timezone: 'America/Sao_Paulo',
  location: 'Matriz',
  status: 'scheduled',
  finishedAt: null,
  version: 1,
};
const before = new Date('2027-01-10T19:59:59.000Z');
const start = new Date(event.startsAt);

describe('the functions of a person on the roster', () => {
  it('may be more than one, from the list and of the ministry', () => {
    expect(
      cleanRosterFunctions({ functions: ['voice', 'guitar'], customFunctions: [' Sanfona '] }),
    ).toEqual({
      ok: true,
      value: { functions: ['voice', 'guitar'], customFunctions: ['Sanfona'] },
    });
  });

  it('come in the order of the list, without repetition, ignoring case, accents and spaces', () => {
    expect(
      cleanRosterFunctions({
        functions: ['guitar', 'voice', 'guitar'],
        customFunctions: ['Órgão  de tubos', 'orgao de tubos', '  '],
      }),
    ).toEqual({
      ok: true,
      value: { functions: ['voice', 'guitar'], customFunctions: ['Órgão de tubos'] },
    });
  });

  it('are at least one', () => {
    expect(cleanRosterFunctions({ functions: [], customFunctions: [' '] })).toEqual({
      ok: false,
      error: 'roster-function-required',
    });
  });

  it('have a limit for each person', () => {
    const customFunctions = Array.from({ length: ROSTER_FUNCTIONS_MAX + 1 }, (_, i) => `F ${i}`);

    expect(cleanRosterFunctions({ functions: [], customFunctions })).toEqual({
      ok: false,
      error: 'too-many-roster-functions',
    });
  });
});

describe('answering the roster', () => {
  it('is possible until the event starts', () => {
    expect(checkRosterAnswer(event, before)).toBeNull();
    expect(checkRosterAnswer(event, start)).toBe('event-started');
  });

  it('is not possible for a cancelled event', () => {
    expect(checkRosterAnswer({ ...event, status: 'cancelled' }, before)).toBe('event-cancelled');
  });
});

describe('changing the roster', () => {
  it('is possible while the event is not over, for a last-minute replacement', () => {
    expect(checkRosterChange(event, before)).toBeNull();
    expect(checkRosterChange(event, start)).toBeNull();
  });

  it('is not possible after the event or when it was cancelled', () => {
    const finished = { ...event, finishedAt: '2027-01-10T21:00:00.000Z' };

    expect(checkRosterChange(finished, new Date('2027-01-10T22:00:00.000Z'))).toBe('event-over');
    expect(checkRosterChange({ ...event, status: 'cancelled' }, before)).toBe('event-cancelled');
  });
});

describe('the answers when the event changes', () => {
  const mass = { startsAt: '2027-01-10T20:00:00.000Z', endDate: null, endTime: null };
  const retreat = { ...mass, endDate: '2027-01-12', endTime: '12:00' };
  const now = new Date('2027-01-01T12:00:00.000Z');

  it('stop being valid when the day, the time or the end changes', () => {
    expect(rosterAnswersExpire(mass, { ...mass, startsAt: '2027-01-09T20:00:00.000Z' }, now)).toBe(
      true,
    );
    expect(rosterAnswersExpire(retreat, { ...retreat, endDate: '2027-01-13' }, now)).toBe(true);
    expect(rosterAnswersExpire(retreat, { ...retreat, endTime: '18:00' }, now)).toBe(true);
  });

  it('stay when the event is at the same time, however it is written', () => {
    expect(rosterAnswersExpire(mass, { ...mass, startsAt: '2027-01-10T17:00:00-03:00' }, now)).toBe(
      false,
    );
  });

  it('stay as history when the new time has already passed', () => {
    const corrected = { ...mass, startsAt: '2027-01-10T19:00:00.000Z' };

    expect(rosterAnswersExpire(mass, corrected, new Date('2027-01-11T12:00:00.000Z'))).toBe(false);
  });
});
