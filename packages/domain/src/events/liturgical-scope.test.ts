import { describe, expect, it } from 'vitest';
import { followsLiturgicalCalendar } from './liturgical-scope';

describe('followsLiturgicalCalendar', () => {
  it('shows the liturgical day of a mass (BR32)', () => {
    expect(followsLiturgicalCalendar('mass')).toBe(true);
  });

  it.each(['rehearsal', 'praise-adoration', 'retreat', 'fellowship', 'novena', 'wedding'] as const)(
    'leaves the liturgical day out of a %s event',
    (type) => {
      expect(followsLiturgicalCalendar(type)).toBe(false);
    },
  );
});
