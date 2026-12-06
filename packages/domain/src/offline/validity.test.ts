import { describe, expect, it } from 'vitest';
import { OFFLINE_VALIDITY_DAYS, offlineValidUntil } from './validity';

const issuedAt = new Date('2026-12-06T15:30:00.000Z');

describe('offlineValidUntil', () => {
  it('lasts 7 days from the online authorization when no grant has a term (DEM-006)', () => {
    expect(OFFLINE_VALIDITY_DAYS).toBe(7);
    expect(offlineValidUntil(issuedAt, [null, null])).toEqual(new Date('2026-12-13T15:30:00.000Z'));
  });

  it('lasts 7 days when there is nothing to download', () => {
    expect(offlineValidUntil(issuedAt, [])).toEqual(new Date('2026-12-13T15:30:00.000Z'));
  });

  it('is limited by the earliest term, which holds through the end of its day in UTC', () => {
    expect(offlineValidUntil(issuedAt, ['2026-12-20', '2026-12-08', null])).toEqual(
      new Date('2026-12-08T23:59:59.999Z'),
    );
  });

  it('is not extended by a term later than 7 days', () => {
    expect(offlineValidUntil(issuedAt, ['2027-06-30'])).toEqual(
      new Date('2026-12-13T15:30:00.000Z'),
    );
  });

  it('holds until the end of the day when the term is the issuing day', () => {
    expect(offlineValidUntil(issuedAt, ['2026-12-06'])).toEqual(
      new Date('2026-12-06T23:59:59.999Z'),
    );
  });
});
