import { describe, expect, it } from 'vitest';
import { locationKey } from './location-key';

describe('locationKey', () => {
  it('ignores case, accents and extra spaces, so one place has one record', () => {
    expect(locationKey('  Salão   Paroquial ')).toBe('salao paroquial');
    expect(locationKey('SALAO PAROQUIAL')).toBe('salao paroquial');
  });

  it('keeps what tells two places apart', () => {
    expect(locationKey('Salão paroquial — Centro')).not.toBe(
      locationKey('Salão paroquial — Santa Luzia'),
    );
    expect(locationKey('Capela São José')).not.toBe(locationKey('Capela São João'));
  });
});
