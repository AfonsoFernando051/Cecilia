import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TransposedChordSheet } from './chord-sheet';

afterEach(cleanup);

const source = '{title: Exemplo}\n{key: G}\n{soc: Refrão}\n[G]Luz que [D/F#]nasce\n{eoc}';

describe('TransposedChordSheet', () => {
  it('shows chords transposed to the display key and keeps lyrics', () => {
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="A" />);

    expect(screen.getByText('E/G#')).toBeTruthy();
    expect(screen.getByText('Luz que')).toBeTruthy();
    expect(screen.getByText('Refrão')).toBeTruthy();
  });

  it('announces each line with chords and lyrics for screen readers', () => {
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="G" />);

    expect(screen.getByRole('group', { name: 'G, Luz que, D/F#, nasce' })).toBeTruthy();
  });

  it('can hide chords for singers', () => {
    const { container } = render(
      <TransposedChordSheet source={source} originalKey="G" displayKey="G" showChords={false} />,
    );

    expect(container.querySelector('.chords-hidden')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Luz que nasce' })).toBeTruthy();
  });

  it('falls back to the original chords when a key is invalid', () => {
    render(<TransposedChordSheet source={source} originalKey="H" displayKey="A" />);

    expect(screen.getByText('D/F#')).toBeTruthy();
  });
});
