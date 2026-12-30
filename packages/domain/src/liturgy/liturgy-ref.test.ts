import { describe, expect, it } from 'vitest';
import { computeLiturgicalDay, computeLiturgicalMonth } from './calendar';

const liturgy = (date: string) => computeLiturgicalDay(date).liturgy;

describe('the code of the liturgy', () => {
  it.each([
    ['2026-11-29', 'advent-1', 'B'],
    ['2026-12-08', 'immaculate-conception', null],
    ['2026-12-25', 'christmas', null],
    ['2026-12-27', 'holy-family', 'B'],
    ['2027-01-01', 'mary-mother-of-god', null],
    ['2027-01-06', 'epiphany', null],
    ['2027-01-10', 'baptism-of-the-lord', 'B'],
    ['2027-01-24', 'ordinary-3', 'B'],
    ['2027-02-10', 'ash-wednesday', null],
    ['2027-02-14', 'lent-1', 'B'],
    ['2027-03-21', 'palm-sunday', 'B'],
    ['2027-03-25', 'holy-thursday', null],
    ['2027-03-26', 'good-friday', null],
    ['2027-03-27', 'easter-vigil', 'B'],
    ['2027-03-28', 'easter-sunday', null],
    ['2027-04-04', 'easter-2', 'B'],
    ['2027-05-16', 'pentecost', 'B'],
    ['2027-05-27', 'corpus-christi', 'B'],
    ['2027-08-06', 'transfiguration', 'B'],
    ['2027-11-21', 'christ-the-king', 'B'],
    ['2027-11-28', 'advent-1', 'C'],
  ])('on %s is %s, year %s', (date, celebration, cycle) => {
    expect(liturgy(date)).toEqual({ celebration, cycle });
  });

  it.each([
    ['2025-11-30', 'A'],
    ['2026-11-22', 'A'],
    ['2028-02-06', 'C'],
    ['2028-12-03', 'A'],
  ])('on %s follows the liturgical year %s, which starts in Advent', (date, cycle) => {
    expect(liturgy(date)?.cycle).toBe(cycle);
  });

  it('comes also for the evening Mass', () => {
    expect(computeLiturgicalDay('2027-01-23').evening?.liturgy).toEqual({
      celebration: 'ordinary-3',
      cycle: 'B',
    });
  });

  it('does not exist on a weekday without a celebration of its own', () => {
    expect(liturgy('2027-06-07')).toBeUndefined();
    expect(liturgy('2027-03-30')).toBeUndefined();
  });

  it('exists on every Sunday and never names two celebrations with one code', () => {
    const names = new Map<string, string>();
    for (const region of ['geral', 'BR'] as const) {
      for (let year = 2025; year <= 2045; year += 1) {
        for (let month = 1; month <= 12; month += 1) {
          for (const day of computeLiturgicalMonth(year, month, region)) {
            const sunday = new Date(`${day.date}T00:00:00Z`).getUTCDay() === 0;
            if (sunday) expect(day.liturgy, day.date).toBeDefined();
            if (!day.liturgy) continue;
            const { celebration } = day.liturgy;
            expect(names.get(celebration) ?? day.celebration).toBe(day.celebration);
            names.set(celebration, day.celebration);
          }
        }
      }
    }
    expect(new Set(names.values()).size).toBe(names.size);
  }, 30_000);
});
