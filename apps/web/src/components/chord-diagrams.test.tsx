import { parseChordPro } from '@missa/chords';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChordDiagrams } from './chord-diagrams';
import { TransposedChordSheet } from './chord-sheet';

afterEach(cleanup);

const source = '{key: G}\n[G]Luz que [D/F#]nasce, [G]luz que [C]brilha';

describe('ChordDiagrams', () => {
  it('desenha cada acorde da música uma vez, na ordem em que aparece', () => {
    render(<ChordDiagrams song={parseChordPro(source)} />);

    const region = screen.getByRole('region', { name: 'Acordes da música' });
    const names = within(region)
      .getAllByRole('img')
      .map((image) => image.getAttribute('aria-label')?.split(':')[0]);
    expect(names).toEqual(['G', 'D/F#', 'C']);
  });

  it('descreve cada desenho para o leitor de tela', () => {
    render(<ChordDiagrams song={parseChordPro('[C]Lá')} />);

    expect(
      screen.getByRole('img', {
        name:
          'C: corda 6 abafada, corda 5 na casa 3 com o dedo 3, corda 4 na casa 2 com o dedo 2, ' +
          'corda 3 solta, corda 2 na casa 1 com o dedo 1, corda 1 solta',
      }),
    ).toBeTruthy();
  });

  it('mostra o nome do acorde sobre o desenho', () => {
    render(<ChordDiagrams song={parseChordPro('[Am]Lá')} />);

    expect(screen.getByText('Am')).toBeTruthy();
  });

  it('indica a casa inicial do desenho feito mais acima no braço', () => {
    render(<ChordDiagrams song={parseChordPro('[C#m]Lá')} />);

    expect(screen.getByRole('img').textContent).toContain('4');
  });

  it('não mostra nada numa música sem acordes', () => {
    const { container } = render(<ChordDiagrams song={parseChordPro('Só letra')} />);

    expect(container.innerHTML).toBe('');
  });
});

describe('TransposedChordSheet com desenhos', () => {
  it('mostra os desenhos acima da cifra, no tom de exibição', () => {
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="A" showDiagrams />);

    const region = screen.getByRole('region', { name: 'Acordes da música' });
    expect(within(region).getByText('E/G#')).toBeTruthy();
    expect(
      region.compareDocumentPosition(screen.getByRole('group', { name: /Luz que/ })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('não mostra desenhos sem pedido', () => {
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="G" />);

    expect(screen.queryByRole('region', { name: 'Acordes da música' })).toBeNull();
  });
});
