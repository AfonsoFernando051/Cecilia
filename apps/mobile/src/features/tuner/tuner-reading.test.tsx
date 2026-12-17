import { describeTunerReading, dialAngle, dialPoint } from '@missa/app-core';
import type { TunerMode } from '@missa/chords';
import { nativeTheme } from '@missa/design-tokens';
import { ptBR } from '@missa/i18n';
import { render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../theme/theme';
import { DIAL_CENTER, DIAL_RADIUS, TunerReadingView } from './tuner-reading';

const guitar: TunerMode = { kind: 'instrument', tuning: 'guitar', lockedString: null };
const A2 = 45;
const { colors } = nativeTheme('light');

function show(cents: number, { inTune = false, sounding = true } = {}) {
  const description = describeTunerReading(
    { kind: 'note', note: A2, string: 1, cents, inTune, sounding },
    guitar,
    ptBR,
  );
  return render(
    <ThemeProvider>
      <TunerReadingView description={description} cents={cents} />
    </ThemeProvider>,
  );
}

// O ponteiro fica escondido do leitor de tela: a leitura já diz tudo em texto.
const needle = () => screen.getByTestId('tuner-needle', { includeHiddenElements: true });
/** Onde o marcador está no arco, no sistema de coordenadas do mostrador. */
const markerAt = (cents: number) => dialPoint(dialAngle(cents), DIAL_RADIUS, DIAL_CENTER);

describe('TunerReadingView', () => {
  it.each([[0], [-25], [12.5], [50]])(
    'puts the marker of %d cents on its place of the dial',
    async (cents) => {
      await show(cents, { inTune: cents === 0 });

      expect(Number(needle().props.cx)).toBeCloseTo(markerAt(cents).x);
      expect(Number(needle().props.cy)).toBeCloseTo(markerAt(cents).y);
    },
  );

  it.each([
    [-80, -50, '−80 cents'],
    [120, 50, '+120 cents'],
  ])('keeps the marker at the end of the dial beyond 50 cents (%d)', async (cents, end, text) => {
    await show(cents);

    expect(Number(needle().props.cx)).toBeCloseTo(markerAt(end).x);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it.each([
    [-12, false, 'Aperte a corda', 'lucide-arrow-up'],
    [12, false, 'Afrouxe a corda', 'lucide-arrow-down'],
    [2, true, 'Afinado', 'lucide-check'],
  ])(
    'gives the action of %d cents a shape besides the color',
    async (cents, inTune, label, shape) => {
      await show(cents, { inTune });

      expect(screen.getByText(label)).toBeTruthy();
      // A forma desenhada, não só o nome da ação: seta para cima, para baixo ou visto.
      expect(screen.getByTestId('tuner-action-icon', { includeHiddenElements: true })).toHaveProp(
        'className',
        expect.stringMatching(new RegExp(`(^| )${shape}( |$)`)),
      );
    },
  );

  it('marks the tuned note with the success color, on the note and on the action', async () => {
    await show(2, { inTune: true });

    expect(screen.getByText('A2')).toHaveStyle({ color: colors.success });
    expect(screen.getByText('Afinado')).toHaveStyle({ color: colors.success });
  });

  it('reads the whole reading to the screen reader at once', async () => {
    await show(-12);

    expect(screen.getByLabelText('Lá 2, 12 cents abaixo. Aperte a corda.')).toBeTruthy();
  });

  it('says when the reading on screen is from a sound that stopped', async () => {
    await show(-12, { sounding: false });

    expect(screen.getByText('Sem som')).toBeTruthy();
    expect(screen.getByText('A2')).toHaveStyle({ color: colors.mutedForeground });
    expect(screen.getByLabelText('Lá 2, 12 cents abaixo. Aperte a corda. Sem som')).toBeTruthy();
  });

  it('asks for a string and shows no needle while waiting', async () => {
    await render(
      <ThemeProvider>
        <TunerReadingView
          description={describeTunerReading({ kind: 'waiting' }, guitar, ptBR)}
          cents={0}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('Toque uma corda')).toBeTruthy();
    expect(screen.queryByTestId('tuner-needle', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('Sem som')).toBeNull();
  });
});
