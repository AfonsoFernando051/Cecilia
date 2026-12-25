import { describe, expect, it } from 'vitest';
import { mondayOf } from './week';

describe('mondayOf', () => {
  it.each([
    ['a monday', '2026-12-21', '2026-12-21'],
    ['a friday', '2026-12-25', '2026-12-21'],
    ['a sunday, which closes the week', '2026-12-27', '2026-12-21'],
    ['a week that crosses the year', '2027-01-01', '2026-12-28'],
  ])('finds the monday of %s', (_, date, monday) => {
    expect(mondayOf(date)).toBe(monday);
  });
});
