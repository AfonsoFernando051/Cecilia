import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { TransposedChordSheet } from './chord-sheet';

afterEach(cleanup);

const source = '{title: Exemplo}\n{key: G}\n{soc: Refrão}\n[G]Luz que [D/F#]nasce\n{eoc}';

describe('TransposedChordSheet', () => {
  it('shows chords transposed to the display key and keeps lyrics', () => {
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="A" />);

    expect(screen.getByText('E/G#')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'A, Luz que, E/G#, nasce' })).toBeTruthy();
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

describe('TransposedChordSheet with riffs (BR37)', () => {
  const withRiff = [
    '{c: Intro}',
    '[G] [D]',
    '',
    '{c: Riff}',
    '[B] [C#] [E]',
    '',
    'E|---0--2---|',
    'B|-1------1-|',
    '',
    '[G]Luz que [D/F#]nasce',
  ].join('\n');

  it('shows the riffs unless asked to hide them', () => {
    render(<TransposedChordSheet source={withRiff} originalKey="G" displayKey="G" />);

    expect(screen.getByText('E|---0--2---|')).toBeTruthy();
    expect(screen.getByText('Riff')).toBeTruthy();
  });

  it('hides the riff and its label, keeping the intro and the lyrics', () => {
    render(
      <TransposedChordSheet source={withRiff} originalKey="G" displayKey="A" showRiffs={false} />,
    );

    expect(screen.queryByText('E|---0--2---|')).toBeNull();
    expect(screen.queryByText('Riff')).toBeNull();
    expect(screen.queryByText('C#')).toBeNull();
    expect(screen.getByText('Intro')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'A, Luz que, E/G#, nasce' })).toBeTruthy();
  });

  it('draws only the chords left in the sheet when the riffs are hidden', () => {
    render(
      <TransposedChordSheet
        source={withRiff}
        originalKey="G"
        displayKey="G"
        showDiagrams
        showRiffs={false}
      />,
    );

    const drawn = screen.getByRole('region', { name: 'Acordes da música' });
    expect(within(drawn).queryByText('C#')).toBeNull();
    expect(within(drawn).getByText('D/F#')).toBeTruthy();
  });
});

describe('TransposedChordSheet layout', () => {
  it('wraps lines only between words, keeping a chord inside its word', () => {
    const { container } = render(
      <TransposedChordSheet source="cla[Em]rear o dia" originalKey="G" displayKey="G" />,
    );

    const words = [...container.querySelectorAll('.chord-word')].map((w) => w.textContent);
    expect(words).toEqual(['claEmrear ', 'o ', 'dia']);
  });
});

describe('the chord diagram on hover, in the musician mode', () => {
  const diagram = (name: RegExp) => screen.queryByRole('img', { hidden: true, name });

  it('shows the diagram of the chord under the mouse, and hides it when the mouse leaves', async () => {
    const user = userEvent.setup();
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="G" chordPreview />);
    expect(diagram(/^G:/)).toBeNull();

    const chord = screen.getByText('G');
    await user.hover(chord);
    expect(diagram(/^G:/)).toBeTruthy();
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toContain('G');

    await user.unhover(chord);
    expect(diagram(/^G:/)).toBeNull();
  });

  it('follows the key shown on the sheet', async () => {
    const user = userEvent.setup();
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="A" chordPreview />);

    await user.hover(screen.getByText('E/G#'));

    expect(diagram(/^E\/G#:/)).toBeTruthy();
  });

  it('keeps the sheet as it is outside the musician mode', async () => {
    const user = userEvent.setup();
    render(<TransposedChordSheet source={source} originalKey="G" displayKey="G" />);

    await user.hover(screen.getByText('G'));

    expect(diagram(/^G:/)).toBeNull();
  });
});
