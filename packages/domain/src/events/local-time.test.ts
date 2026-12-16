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

  it('returns null for invalid input', () => {
    expect(toUtcIso('', '10:00', 'America/Sao_Paulo')).toBeNull();
    expect(toUtcIso('2026-12-06', '25:99', 'America/Sao_Paulo')).toBeNull();
  });
});
