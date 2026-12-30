import { parseChordPro, songBassDiagrams } from '@missa/chords';
import { ptBR } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import { describeBassDiagram } from './describe-bass-diagram';

function describeChord(symbol: string) {
  const [entry] = songBassDiagrams(parseChordPro(`[${symbol}]lá`), 'bass-4');
  if (!entry) throw new Error(`sem desenho para ${symbol}`);
  return describeBassDiagram(entry, ptBR);
}

describe('describeBassDiagram', () => {
  it('começa pela nota que o baixo toca e numera as cordas da aguda para a grave', () => {
    expect(describeChord('C/E')).toBe(
      'C/E no baixo: toque a terça, corda 4 solta; tônica, corda 3 na casa 3; ' +
        'terça, corda 2 na casa 2; quinta, corda 1 solta; oitava, corda 1 na casa 5',
    );
  });
});
