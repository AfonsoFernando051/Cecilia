import { parseChordPro } from '@missa/chords';
import { render, screen, within } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { ChordDiagrams } from './chord-diagrams';
import { ChordSheet } from './chord-sheet';

const renderDiagrams = (source: string) =>
  render(
    <ThemeProvider>
      <ChordDiagrams song={parseChordPro(source)} />
    </ThemeProvider>,
  );

describe('ChordDiagrams', () => {
  it('draws each chord of the song once, in order of appearance', async () => {
    await renderDiagrams('[G]Luz que [D/F#]nasce, [G]luz que [C]brilha');

    const names = screen
      .getAllByRole('image')
      .map((image) => String(image.props.accessibilityLabel).split(':')[0]);
    expect(names).toEqual(['G', 'D/F#', 'C']);
  });

  it('describes each diagram for screen readers', async () => {
    await renderDiagrams('[C]Lá');

    expect(
      screen.getByLabelText(
        'C: corda 6 abafada, corda 5 na casa 3 com o dedo 3, corda 4 na casa 2 com o dedo 2, ' +
          'corda 3 solta, corda 2 na casa 1 com o dedo 1, corda 1 solta',
      ),
    ).toBeTruthy();
  });

  it('shows the chord name above the diagram without reading it twice', async () => {
    await renderDiagrams('[Am]Lá');

    expect(screen.getByText('Am', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByText('Am')).toBeNull();
  });

  it('shows nothing for a song without chords', async () => {
    await renderDiagrams('Só letra');

    expect(screen.queryByLabelText('Acordes da música')).toBeNull();
  });
});

describe('ChordSheet with diagrams', () => {
  const source = '[G]Luz que [D/F#]nasce';

  it('draws the chords above the sheet in the display key', async () => {
    await render(
      <ThemeProvider>
        <ChordSheet source={source} originalKey="G" displayKey="A" showDiagrams />
      </ThemeProvider>,
    );

    const diagrams = screen.getByLabelText('Acordes da música');
    expect(within(diagrams).getByLabelText(/^E\/G#: /)).toBeTruthy();
  });

  it('draws nothing unless asked', async () => {
    await render(
      <ThemeProvider>
        <ChordSheet source={source} originalKey="G" displayKey="G" />
      </ThemeProvider>,
    );

    expect(screen.queryByLabelText('Acordes da música')).toBeNull();
  });
});
