import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { ThemeProvider } from '../theme/theme';
import { ChordSheet } from './chord-sheet';

const source = '{soc: Refrão}\n[G]Luz que [D/F#]nasce\n{eoc}';
const renderSheet = (props: Partial<Parameters<typeof ChordSheet>[0]> = {}) =>
  render(
    <ThemeProvider>
      <ChordSheet source={source} originalKey="G" displayKey="G" {...props} />
    </ThemeProvider>,
  );

describe('ChordSheet', () => {
  it('shows transposed chords and announces each line', async () => {
    await renderSheet({ displayKey: 'A' });

    expect(screen.getByText('E/G#')).toBeTruthy();
    expect(screen.getByText('Refrão')).toBeTruthy();
    expect(screen.getByLabelText('A, Luz que, E/G#, nasce')).toBeTruthy();
  });

  it('can hide the chords', async () => {
    await renderSheet({ showChords: false });

    expect(screen.queryByText('D/F#')).toBeNull();
    expect(screen.getByLabelText('Luz que nasce')).toBeTruthy();
  });

  it('applies the requested text size', async () => {
    await renderSheet({ fontSize: 28 });

    expect(screen.getByText('D/F#')).toHaveStyle({ fontSize: 28 });
  });
});

describe('ChordSheet with riffs (BR37)', () => {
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
  const drawn = () =>
    screen
      .getAllByRole('image')
      .map((image) => String(image.props.accessibilityLabel).split(':')[0]);

  it('shows the riffs unless asked to hide them', async () => {
    await renderSheet({ source: withRiff });

    expect(screen.getByText('E|---0--2---|')).toBeTruthy();
    expect(screen.getByText('Riff')).toBeTruthy();
  });

  it('hides the riff and its label, keeping the intro and the lyrics', async () => {
    await renderSheet({ source: withRiff, displayKey: 'A', showRiffs: false });

    expect(screen.queryByText('E|---0--2---|')).toBeNull();
    expect(screen.queryByText('Riff')).toBeNull();
    expect(screen.queryByText('C#')).toBeNull();
    expect(screen.getByText('Intro')).toBeTruthy();
    expect(screen.getByLabelText('A, Luz que, E/G#, nasce')).toBeTruthy();
  });

  it('draws only the chords left in the sheet when the riffs are hidden', async () => {
    await renderSheet({ source: withRiff, showDiagrams: true, showRiffs: false });

    expect(drawn()).toEqual(['G', 'D', 'D/F#']);
  });
});

describe('the chord diagram on tap, in the musician mode', () => {
  it('opens the diagram of the chord touched, and closes it', async () => {
    await renderSheet({ chordPreview: true });

    await fireEvent.press(screen.getByText('D/F#'));

    const sheet = screen.getByTestId('chord-preview');
    expect(within(sheet).getByRole('header', { name: 'Acorde D/F#' })).toBeTruthy();
    expect(within(sheet).getByRole('image', { name: /^D\/F#:/ })).toBeTruthy();

    await fireEvent.press(within(sheet).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByTestId('chord-preview')).toBeNull();
  });

  it('follows the key shown on the sheet', async () => {
    await renderSheet({ chordPreview: true, displayKey: 'A' });

    await fireEvent.press(screen.getByText('E/G#'));

    expect(screen.getByRole('image', { name: /^E\/G#:/ })).toBeTruthy();
  });

  it('offers each diagram to the screen reader as an action of the line', async () => {
    await renderSheet({ chordPreview: true });
    const line = screen.getByLabelText('G, Luz que, D/F#, nasce');

    expect(line.props.accessibilityActions).toEqual([
      { name: 'chord-0', label: 'Ver o desenho de G' },
      { name: 'chord-1', label: 'Ver o desenho de D/F#' },
    ]);
    await fireEvent(line, 'accessibilityAction', { nativeEvent: { actionName: 'chord-1' } });

    expect(screen.getByRole('header', { name: 'Acorde D/F#' })).toBeTruthy();
  });

  it('keeps the chords as text outside the musician mode', async () => {
    await renderSheet();

    await fireEvent.press(screen.getByText('D/F#'));

    expect(screen.queryByTestId('chord-preview')).toBeNull();
  });
});
