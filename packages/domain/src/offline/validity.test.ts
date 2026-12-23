import { describe, expect, it } from 'vitest';
import { OFFLINE_VALIDITY_DAYS, offlineValidUntil } from './validity';

describe('offlineValidUntil', () => {
  it('lasts 7 days from the online check (DEM-006)', () => {
    const issuedAt = new Date('2026-12-06T15:30:00.000Z');

    expect(OFFLINE_VALIDITY_DAYS).toBe(7);
    expect(offlineValidUntil(issuedAt)).toEqual(new Date('2026-12-13T15:30:00.000Z'));
  });
});
