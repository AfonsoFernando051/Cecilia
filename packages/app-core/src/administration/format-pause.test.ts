import { describe, expect, it } from 'vitest';
import { formatPausedUntil } from './format-pause';

describe('formatPausedUntil', () => {
  it('writes day, month and the time, in the zone asked for', () => {
    expect(formatPausedUntil('2026-12-11T13:05:00.000Z', 'UTC')).toBe('11/12 às 13:05');
    expect(formatPausedUntil('2026-12-11T13:05:00.000Z', 'America/Sao_Paulo')).toBe(
      '11/12 às 10:05',
    );
  });

  it('keeps the leading zeros and uses 24 hours', () => {
    expect(formatPausedUntil('2026-01-02T00:03:00.000Z', 'UTC')).toBe('02/01 às 00:03');
    expect(formatPausedUntil('2026-01-02T23:59:00.000Z', 'UTC')).toBe('02/01 às 23:59');
  });
});
