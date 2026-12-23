import { describe, expect, it } from 'vitest';
import { ptBR } from './locales/pt-BR';

const { privacy, terms } = ptBR.legal;

describe.each([
  ['privacy', privacy],
  ['terms', terms],
])('minimum age in %s', (_name, document) => {
  const text = document.sections.flatMap(({ paragraphs }) => paragraphs).join('\n');

  it('requires at least 13 years', () => {
    expect(text).toContain('O Cecília é para quem tem 13 anos ou mais.');
  });

  it('keeps the guardian authorization for people under 18', () => {
    expect(text).toMatch(/De 13 a 17 anos, .*autorização da mãe, do pai ou de outro responsável/);
  });

  it('does not make an exception for younger children', () => {
    expect(text).not.toMatch(/menores de 12 anos/i);
  });
});
