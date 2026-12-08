import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { formatDayAndMonth, monthGrid, monthLabel, shiftMonth } from './month-grid';

describe('monthGrid', () => {
  it('starts weeks on Sunday and pads the edges with null', () => {
    const grid = monthGrid({ year: 2026, month: 12 });

    // 1º de dezembro de 2026 é uma terça-feira.
    expect(grid.slice(0, 4)).toEqual([null, null, '2026-12-01', '2026-12-02']);
    expect(grid.filter(Boolean)).toHaveLength(31);
    expect(grid.length % 7).toBe(0);
  });

  it('handles leap years', () => {
    expect(monthGrid({ year: 2028, month: 2 }).filter(Boolean)).toHaveLength(29);
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
  });
});

describe('monthLabel', () => {
  it('names the month in Portuguese', () => {
    expect(monthLabel({ year: 2026, month: 12 }, ptBR)).toBe('Dezembro de 2026');
  });
});

describe('formatDayAndMonth', () => {
  it('speaks the day of a date', () => {
    expect(formatDayAndMonth('2026-12-06', ptBR)).toBe('6 de dezembro');
  });
});
