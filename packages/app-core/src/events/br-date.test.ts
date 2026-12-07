import { describe, expect, it } from 'vitest';
import { formatBrDate } from './br-date';

describe('formatBrDate', () => {
  it('converts ISO to DD/MM/AAAA and ignores invalid input', () => {
    expect(formatBrDate('2026-12-06')).toBe('06/12/2026');
    expect(formatBrDate('ontem')).toBe('');
  });
});
