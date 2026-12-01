import { render, screen } from '@testing-library/react-native';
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
