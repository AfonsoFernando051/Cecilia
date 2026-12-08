import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { formatNumericDate } from './numeric-date';

describe('formatNumericDate', () => {
  it('converts ISO to DD/MM/AAAA and ignores invalid input', () => {
    expect(formatNumericDate('2026-12-06', ptBR)).toBe('06/12/2026');
    expect(formatNumericDate('ontem', ptBR)).toBe('');
  });
});
