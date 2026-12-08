import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import {
  formatEventDate,
  formatEventHours,
  formatEventTime,
  formatInstant,
  localDateOf,
  localTimeOf,
  toUtcIso,
} from './event-time';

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
  const now = new Date('2026-11-30T12:00:00.000Z');
  const format = (startsAt: string) =>
    formatEventDate(startsAt, 'America/Sao_Paulo', now, null, ptBR);

  it('formats weekday and date in pt-BR, capitalizing only the first letter', () => {
    expect(format('2026-12-06T13:00:00.000Z')).toBe('Domingo, 6 de dezembro');
  });

  it('shows the year of a date that is not in the current year', () => {
    expect(format('2001-10-30T12:00:00.000Z')).toBe('Terça-feira, 30 de outubro de 2001');
    expect(format('2027-01-10T13:00:00.000Z')).toBe('Domingo, 10 de janeiro de 2027');
  });

  it('compares the years in the event time zone, not in UTC', () => {
    expect(format('2027-01-01T01:00:00.000Z')).toBe('Quinta-feira, 31 de dezembro');
    // 22h de 31/12 em São Paulo: em UTC o ano já virou, mas o evento do dia segue sem ano.
    const newYearsEve = new Date('2027-01-01T01:00:00.000Z');
    expect(
      formatEventDate('2026-12-31T15:00:00.000Z', 'America/Sao_Paulo', newYearsEve, null, ptBR),
    ).toBe('Quinta-feira, 31 de dezembro');
  });
});

describe('formatEventTime', () => {
  it('formats the local time', () => {
    expect(formatEventTime('2026-12-06T13:00:00.000Z', 'America/Sao_Paulo', ptBR)).toBe('10:00');
  });
});

describe('formatEventHours', () => {
  const start = '2026-12-11T22:00:00.000Z';

  it('shows only the start when there is no end time', () => {
    expect(formatEventHours(start, 'America/Sao_Paulo', null, ptBR)).toBe('19:00');
  });

  it('shows the end time of a retreat', () => {
    expect(formatEventHours(start, 'America/Sao_Paulo', '16:00', ptBR)).toBe(
      '19:00, término às 16:00',
    );
  });
});

describe('formatInstant', () => {
  it('formats the date and the local time of an instant', () => {
    expect(formatInstant('2026-12-07T12:00:00.000Z', 'America/Sao_Paulo', ptBR)).toBe(
      '7 de dezembro às 09:00',
    );
  });

  it('follows the time zone of the reader, even across midnight', () => {
    expect(formatInstant('2026-12-08T02:30:00.000Z', 'America/Sao_Paulo', ptBR)).toBe(
      '7 de dezembro às 23:30',
    );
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

describe('formatEventDate of a retreat', () => {
  const now = new Date('2026-11-30T12:00:00.000Z');
  const start = '2026-12-11T22:00:00.000Z';

  it('shows the first and the last day', () => {
    expect(formatEventDate(start, 'America/Sao_Paulo', now, '2026-12-13', ptBR)).toBe(
      'Sexta-feira, 11 de dezembro a domingo, 13 de dezembro',
    );
  });

  it('shows a one-day retreat as a single date', () => {
    expect(formatEventDate(start, 'America/Sao_Paulo', now, '2026-12-11', ptBR)).toBe(
      'Sexta-feira, 11 de dezembro',
    );
  });

  it('shows the year of a last day in another year', () => {
    expect(
      formatEventDate('2026-12-31T22:00:00.000Z', 'America/Sao_Paulo', now, '2027-01-02', ptBR),
    ).toBe('Quinta-feira, 31 de dezembro a sábado, 2 de janeiro de 2027');
  });
});
