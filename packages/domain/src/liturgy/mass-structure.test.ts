import { describe, expect, it } from 'vitest';
import { massMoments } from './mass-structure';
import type { LiturgicalDay } from './types';

const day = (overrides: Partial<LiturgicalDay> = {}): LiturgicalDay => ({
  date: '2026-12-06',
  region: 'BR',
  celebration: 'Domingo fictício',
  season: 'ordinary',
  color: 'green',
  gloria: true,
  source: { name: 'Dados fictícios', version: 'mock-1', isMock: true, reviewed: false },
  ...overrides,
});

describe('massMoments', () => {
  it('follows the editable template order', () => {
    expect(massMoments(day())).toEqual([
      'entrance',
      'penitential',
      'gloria',
      'psalm',
      'gospel_acclamation',
      'offertory',
      'holy',
      'amen',
      'lamb_of_god',
      'communion',
      'thanksgiving',
      'final',
    ]);
  });

  it('omits the Gloria when the day data says it does not apply', () => {
    expect(massMoments(day({ gloria: false }))).not.toContain('gloria');
  });

  it('offers the Gloria when only the evening Mass has it', () => {
    const evening = {
      celebration: 'Solenidade fictícia',
      season: 'christmas' as const,
      color: 'white' as const,
      gloria: true,
    };

    expect(massMoments(day({ gloria: false, evening }))).toContain('gloria');
  });

  it('keeps the Gloria when the day is unknown so the coordinator decides', () => {
    expect(massMoments(null)).toContain('gloria');
  });
});
