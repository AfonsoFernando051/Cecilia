import { parseChordPro, songChordDiagrams } from '@missa/chords';
import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeChordDiagram } from './describe-chord-diagram';

function entry(symbol: string) {
  const found = songChordDiagrams(parseChordPro(`[${symbol}]lá`))[0];
  if (!found) throw new Error(`sem desenho para ${symbol}`);
  return found;
}

describe('describeChordDiagram', () => {
  it('lê as cordas da mais grave à mais aguda, numeradas como no violão', () => {
    expect(describeChordDiagram(entry('C'), ptBR)).toBe(
      'C: corda 6 abafada, corda 5 na casa 3 com o dedo 3, corda 4 na casa 2 com o dedo 2, ' +
        'corda 3 solta, corda 2 na casa 1 com o dedo 1, corda 1 solta',
    );
  });

  it('anuncia a pestana antes das cordas', () => {
    expect(describeChordDiagram(entry('F'), ptBR)).toMatch(
      /^F: pestana na casa 1, da corda 6 à corda 1, corda 6 na casa 1/,
    );
  });

  it('diz a casa inicial quando o desenho não começa no nut', () => {
    expect(describeChordDiagram(entry('C#m'), ptBR)).toMatch(/^C#m: a partir da casa 4, /);
  });
});
