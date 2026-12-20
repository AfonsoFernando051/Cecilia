import { describe, expect, it } from 'vitest';
import { localDateOf, localTimeOf, toUtcIso } from './local-time';

describe('localDateOf', () => {
  it('uses the event time zone, not UTC', () => {
    expect(localDateOf('2026-12-07T01:30:00.000Z', 'America/Sao_Paulo')).toBe('2026-12-06');
    expect(localDateOf('2026-12-06T13:00:00.000Z', 'America/Sao_Paulo')).toBe('2026-12-06');
  });
});

describe('localTimeOf', () => {
  it('returns the 24-hour clock of the event time zone', () => {
    expect(localTimeOf('2026-12-07T01:05:00.000Z', 'America/Sao_Paulo')).toBe('22:05');
    expect(localTimeOf('2026-12-06T04:00:00.000Z', 'America/Manaus')).toBe('00:00');
  });
});

describe('toUtcIso', () => {
  it('converts a local date and time in the event time zone to UTC', () => {
    expect(toUtcIso('2026-12-06', '10:00', 'America/Sao_Paulo')).toBe('2026-12-06T13:00:00.000Z');
  });

  it('keeps the local hour on both sides of a daylight saving change', () => {
    expect(toUtcIso('2027-03-13', '17:00', 'America/New_York')).toBe('2027-03-13T22:00:00.000Z');
    expect(toUtcIso('2027-03-15', '17:00', 'America/New_York')).toBe('2027-03-15T21:00:00.000Z');
  });

  it('takes the first of the two instants of a local time that happens twice', () => {
    expect(toUtcIso('2027-11-07', '01:30', 'America/New_York')).toBe('2027-11-07T05:30:00.000Z');
  });

  // RFC 5545: a hora que não existe vale com o deslocamento de antes do salto, e cai depois dele.
  it.each([
    ['New York', '2027-03-14', '02:30', 'America/New_York', '2027-03-14T07:30:00.000Z'],
    ['Lisbon', '2027-03-28', '01:30', 'Europe/Lisbon', '2027-03-28T01:30:00.000Z'],
    ['Sydney', '2027-10-03', '02:30', 'Australia/Sydney', '2027-10-02T16:30:00.000Z'],
    ['Santiago', '2027-09-05', '00:30', 'America/Santiago', '2027-09-05T04:30:00.000Z'],
  ])(
    'moves a time skipped by daylight saving in %s to after the jump',
    (_, date, time, zone, utc) => {
      expect(toUtcIso(date, time, zone)).toBe(utc);
      expect(localDateOf(utc, zone)).toBe(date);
    },
  );

  it('changes the date only where the jump crosses midnight, as in Nuuk', () => {
    const utc = toUtcIso('2027-03-27', '23:30', 'America/Godthab');

    expect(utc).toBe('2027-03-28T01:30:00.000Z');
    expect(localDateOf(utc ?? '', 'America/Godthab')).toBe('2027-03-28');
    expect(localTimeOf(utc ?? '', 'America/Godthab')).toBe('00:30');
  });

  it('returns null for invalid input', () => {
    expect(toUtcIso('', '10:00', 'America/Sao_Paulo')).toBeNull();
    expect(toUtcIso('2026-12-06', '25:99', 'America/Sao_Paulo')).toBeNull();
  });
});
