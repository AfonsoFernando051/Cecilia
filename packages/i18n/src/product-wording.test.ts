import { describe, expect, it } from 'vitest';
import { ptBR } from './locales/pt-BR';

function messagesOf(value: unknown, path = 'ptBR'): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value !== 'object' || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => messagesOf(child, `${path}.${key}`));
}

describe('the wording of the app', () => {
  it('presents a product: no message calls it a prototype or an MVP', () => {
    const offenders = messagesOf(ptBR).filter(([, text]) => /prot[óo]tipo|\bMVP\b/i.test(text));

    expect(offenders).toEqual([]);
  });

  it('does not borrow the name of the tuner studied as a reference (ADR-033)', () => {
    const offenders = messagesOf(ptBR).filter(([, text]) => /cifra\s*club/i.test(text));

    expect(offenders).toEqual([]);
  });
});
