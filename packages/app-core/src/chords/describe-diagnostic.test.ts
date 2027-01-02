import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeDiagnostic } from './describe-diagnostic';

describe('describeDiagnostic', () => {
  it('names the line and the problem in Portuguese', () => {
    expect(describeDiagnostic({ code: 'unclosed-chord', severity: 'error', line: 3 }, ptBR)).toBe(
      'Linha 3: colchete de acorde aberto sem fechamento.',
    );
    expect(
      describeDiagnostic({ code: 'unrecognized-chord', severity: 'warning', line: 1 }, ptBR),
    ).toBe('Linha 1: acorde não reconhecido; ele será mostrado como anotação.');
  });

  it('has a message for every diagnostic code', () => {
    const codes = [
      'unclosed-chord',
      'unrecognized-chord',
      'ambiguous-major',
      'malformed-directive',
      'unknown-directive',
      'invalid-key',
      'unexpected-section-end',
      'unclosed-section',
    ] as const;

    for (const code of codes) {
      expect(describeDiagnostic({ code, severity: 'warning', line: 2 }, ptBR)).toMatch(
        /^Linha 2: .+\.$/,
      );
    }
  });
});
