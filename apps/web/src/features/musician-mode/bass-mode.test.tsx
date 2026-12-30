import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { chooseCapo } from '../../test/choose-capo';
import { chordDiagramsRegion, inChordSheet } from '../../test/chord-sheet-queries';
import { openKeyPanel } from '../../test/open-key-panel';
import { renderApp } from '../../test/render-app';
import { MusicianScreen } from './musician-screen';
import { SongMusicianScreen } from './song-musician-screen';

const { events, songs } = MOCK_IDS;
const title = () => screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });
const bassRegion = () => screen.queryByRole('region', { name: 'Notas do baixo' });

async function openSong() {
  const user = userEvent.setup();
  const view = await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
  await title();
  return { ...view, user };
}

async function chooseInstrument(user: UserEvent, name: string) {
  await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
  await user.click(screen.getByRole('radio', { name }));
  await user.keyboard('{Escape}');
}

/** As notas em destaque na cifra, na ordem. */
const bassNotes = () =>
  [...document.querySelectorAll('.chord-sheet .bass-note')].map((note) => note.textContent);

describe('the Bass mode of the musician mode (BR68)', () => {
  it('reads for the guitar until the person says otherwise', async () => {
    await openSong();

    expect(chordDiagramsRegion()).toBeTruthy();
    expect(bassRegion()).toBeNull();
    expect(bassNotes()).toEqual([]);
  });

  it('highlights the bass note inside each chord, the one after the slash when inverted', async () => {
    const { user } = await openSong();

    await chooseInstrument(user, 'Baixo 4 cordas');

    const inverted = [...document.querySelectorAll('.chord-sheet .chord-symbol')].find(
      (chord) => chord.textContent === 'D/F#',
    );
    expect(inverted?.querySelector('.bass-note')?.textContent).toBe('F#');
    expect(bassNotes()[0]).toBe('G');
  });

  it('draws the notes on the bass neck instead of the guitar shapes', async () => {
    const { user } = await openSong();

    await chooseInstrument(user, 'Baixo 5 cordas');

    expect(chordDiagramsRegion()).toBeNull();
    const region = bassRegion();
    if (!region) throw new Error('faixa do baixo não encontrada');
    expect(
      within(region).getByRole('img', { name: /^D\/F# no baixo: toque a terça/ }),
    ).toBeTruthy();
    expect(screen.getByText(/^T: tônica/)).toBeTruthy();
  });

  it('hides the bass drawings with the same switch as the guitar ones', async () => {
    const { user } = await openSong();
    await chooseInstrument(user, 'Baixo 4 cordas');

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar desenhos dos acordes' }));

    expect(bassRegion()).toBeNull();
    expect(bassNotes()[0]).toBe('G');
  });

  it('writes the sheet in the key that sounds, whatever the capo of the guitar', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();
    await openKeyPanel(user);
    await chooseCapo(user, 'Capotraste', 2);
    expect(inChordSheet().getByText('C/E')).toBeTruthy();

    await chooseInstrument(user, 'Baixo 4 cordas');

    expect(bassNotes()[0]).toBe('G');
    await openKeyPanel(user);
    expect(screen.queryByRole('button', { name: /^Capotraste/ })).toBeNull();
    expect(
      screen.getByText(
        'Modo Baixo: a cifra está no tom que soa, G. O capotraste na 2ª casa é só do violão.',
      ),
    ).toBeTruthy();

    await chooseInstrument(user, 'Violão');
    expect(inChordSheet().getByText('C/E')).toBeTruthy();
  });

  it('shows the notes of one chord under the mouse', async () => {
    const { user } = await openSong();
    await chooseInstrument(user, 'Baixo 4 cordas');
    const [first] = document.querySelectorAll('.chord-sheet .bass-note');
    if (!first) throw new Error('nota do baixo não encontrada');

    await user.hover(first);

    expect(
      within(screen.getByRole('tooltip', { hidden: true })).getByRole('img', {
        hidden: true,
        name: /^G no baixo: toque a tônica/,
      }),
    ).toBeTruthy();
  });

  it('opens the next sheet already in the Bass mode, on this browser', async () => {
    const first = await openSong();
    await chooseInstrument(first.user, 'Baixo 4 cordas');
    first.unmount();

    await openSong();

    await waitFor(() => expect(bassRegion()).toBeTruthy());
  });
});
