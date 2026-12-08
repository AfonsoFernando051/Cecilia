import { ptBR, type Messages } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { formatDayAndMonth, monthLabel } from '../calendar/month-grid';
import {
  formatEventDate,
  formatEventTime,
  formatInstant,
  formatShortDate,
  formatShortDateTime,
} from './event-time';
import { formatNumericDate } from './numeric-date';

const english: Messages = { ...ptBR, locale: 'en-US' };
const SUNDAY = '2026-12-06T13:00:00.000Z';
const ZONE = 'America/Sao_Paulo';
const NOW = new Date('2026-12-01T12:00:00Z');
const NOON = '2026-12-07T12:00:00.000Z';

describe('dates follow the language of the catalog', () => {
  it('writes event days and hours', () => {
    expect(formatEventDate(SUNDAY, ZONE, NOW, null, english)).toBe('Sunday, December 6');
    expect(formatEventTime(SUNDAY, ZONE, english)).toMatch(/^10:00\sAM$/);
    expect(formatInstant(SUNDAY, ZONE, english)).toMatch(/^December 6\b/);
  });

  it('writes the calendar', () => {
    expect(monthLabel({ year: 2026, month: 12 }, english)).toBe('December 2026');
    expect(formatDayAndMonth('2026-12-06', english)).toBe('December 6');
  });

  it('writes dates made of numbers only', () => {
    expect(formatNumericDate('2026-12-06', english)).toBe('12/06/2026');
    expect(formatShortDate(NOON, english)).toBe('12/7/2026');
    expect(formatShortDateTime(NOON, english)).toMatch(/^12\/7\/26/);
  });
});
