import { describe, expect, it } from 'vitest';
import { formatBrDate, maskBrDate, maskTime, parseBrDate } from './br-date';

describe('parseBrDate', () => {
  it('converts DD/MM/AAAA to ISO', () => {
    expect(parseBrDate('06/12/2026')).toBe('2026-12-06');
  });

  it.each(['', '6/12/2026', '31/02/2026', '00/12/2026', '06/13/2026', '06-12-2026'])(
    'rejects %j',
    (text) => {
      expect(parseBrDate(text)).toBeNull();
    },
  );
});

describe('formatBrDate', () => {
  it('converts ISO to DD/MM/AAAA and ignores invalid input', () => {
    expect(formatBrDate('2026-12-06')).toBe('06/12/2026');
    expect(formatBrDate('ontem')).toBe('');
  });
});

describe('masks', () => {
  it('inserts the slashes while typing digits', () => {
    expect(maskBrDate('0612')).toBe('06/12');
    expect(maskBrDate('06122026')).toBe('06/12/2026');
    expect(maskBrDate('06/12/20269')).toBe('06/12/2026');
  });

  it('inserts the colon in times', () => {
    expect(maskTime('19')).toBe('19');
    expect(maskTime('193')).toBe('19:3');
    expect(maskTime('19:300')).toBe('19:30');
  });
});
