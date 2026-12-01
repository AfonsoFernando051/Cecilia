import { describe, expect, it } from 'vitest';
import { formatEventDate, formatEventTime, localDateOf, localTimeOf, toUtcIso } from './event-time';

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

describe('formatEventDate', () => {
  it('formats weekday and date in pt-BR, capitalizing only the first letter', () => {
    expect(formatEventDate('2026-12-06T13:00:00.000Z', 'America/Sao_Paulo')).toBe(
      'Domingo, 6 de dezembro',
    );
  });
});

describe('formatEventTime', () => {
  it('formats the local time', () => {
    expect(formatEventTime('2026-12-06T13:00:00.000Z', 'America/Sao_Paulo')).toBe('10:00');
  });
});

describe('toUtcIso', () => {
  it('converts a local date and time in the event time zone to UTC', () => {
    expect(toUtcIso('2026-12-06', '10:00', 'America/Sao_Paulo')).toBe('2026-12-06T13:00:00.000Z');
  });

  it('returns null for invalid input', () => {
    expect(toUtcIso('', '10:00', 'America/Sao_Paulo')).toBeNull();
    expect(toUtcIso('2026-12-06', '25:99', 'America/Sao_Paulo')).toBeNull();
  });
});
