import { describe, expect, it } from 'vitest';
import { ptBR } from './messages';
import { pseudoMessages, textsOutsideTheCatalog } from './pseudo';

describe('pseudo-language used to find text written outside the catalog', () => {
  const pseudo = pseudoMessages(ptBR);

  it('marks every text and leaves the original untouched', () => {
    expect(pseudo.moments.entrance).toBe('⟦Entrada⟧');
    expect(pseudo.unreviewedCalendar.summary.startsWith('⟦Calculado')).toBe(true);
    expect(ptBR.moments.entrance).toBe('Entrada');
  });

  it('keeps the same structure', () => {
    expect(Object.keys(pseudo)).toEqual(Object.keys(ptBR));
    expect(Object.keys(pseudo.entitlements)).toEqual(Object.keys(ptBR.entitlements));
  });

  it('keeps lists as lists, with each text marked', () => {
    const [first] = pseudo.legal.privacy.sections;

    expect(Array.isArray(pseudo.legal.privacy.sections)).toBe(true);
    expect(first?.paragraphs[0]).toBe(`⟦${ptBR.legal.privacy.sections[0]?.paragraphs[0]}⟧`);
  });

  it('marks what a text with values returns', () => {
    const versions = (count: number) => (count === 1 ? '1 versão' : `${count} versões`);
    const withValues = pseudoMessages({ ...ptBR, versions } as unknown as typeof ptBR);

    expect((withValues as unknown as { versions: typeof versions }).versions(2)).toBe(
      '⟦2 versões⟧',
    );
  });
});

describe('textsOutsideTheCatalog', () => {
  it('accepts catalog texts, even one inside another, and symbols around them', () => {
    const texts = ['⟦Entrar⟧', '⟦Linha 2: ⟦acorde⟧.⟧', '⟦Mínimo⟧ · 8', '—', '  '];

    expect(textsOutsideTheCatalog(texts, [])).toEqual([]);
  });

  it('points at what was written outside it', () => {
    const texts = ['Entrar', '⟦Olá⟧, bem-vindo', '⟦Senha⟧'];

    expect(textsOutsideTheCatalog(texts, [])).toEqual(['Entrar', '⟦Olá⟧, bem-vindo']);
  });

  it('leaves out what is data, such as names, longest first', () => {
    const texts = ['Ana · Ana Souza', 'Ana Souza · Coordenação', 'Anapolis'];

    expect(textsOutsideTheCatalog(texts, ['Ana', 'Ana Souza', 'Coordenação'])).toEqual([
      'Anapolis',
    ]);
  });
});

describe('the locale of a catalog', () => {
  it('is not a text, so the pseudo-language keeps it for the formatters', () => {
    expect(pseudoMessages(ptBR).locale).toBe('pt-BR');
  });
});
