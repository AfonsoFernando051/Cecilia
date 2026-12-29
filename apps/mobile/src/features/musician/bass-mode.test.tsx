import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { items } from '../../test/secure-store-mock';
import { MusicianScreen } from './musician-screen';
import { SongMusicianScreen } from './song-musician-screen';

const { events, songs } = MOCK_IDS;
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

async function openSong() {
  const view = await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
  await screen.findByText('Luz da Manhã');
  return view;
}

async function chooseInstrument(name: string) {
  await press('Ajustes de leitura');
  await fireEvent.press(screen.getByRole('button', { name }));
  await press('Fechar');
}

describe('the Bass mode of the musician mode (BR68)', () => {
  beforeEach(() => items.clear());

  it('reads for the guitar until the person says otherwise', async () => {
    await openSong();

    expect(screen.getByLabelText('Acordes da música')).toBeTruthy();
    expect(screen.queryByLabelText('Notas do baixo')).toBeNull();
  });

  it('highlights the bass note and draws it on the bass neck', async () => {
    await openSong();

    await chooseInstrument('Baixo 5 cordas');

    expect(screen.queryByLabelText('Acordes da música')).toBeNull();
    expect(screen.getByLabelText('Notas do baixo')).toBeTruthy();
    expect(screen.getAllByTestId('bass-note')[0]).toHaveTextContent('G');
    expect(screen.getAllByRole('image', { name: /^D\/F# no baixo: toque a terça/ })).toBeTruthy();
  });

  it('opens the notes of the chord touched', async () => {
    await openSong();
    await chooseInstrument('Baixo 4 cordas');

    const [first] = screen.getAllByTestId('bass-note');
    if (!first) throw new Error('nota do baixo não encontrada');
    await fireEvent.press(first);

    const sheet = screen.getByTestId('chord-preview');
    expect(within(sheet).getByRole('header', { name: 'G no baixo' })).toBeTruthy();
    expect(within(sheet).getByRole('image', { name: /^G no baixo: toque a tônica/ })).toBeTruthy();
  });

  it('writes the sheet in the key that sounds, without the capo of the guitar', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await screen.findByText('Luz da Manhã');

    await chooseInstrument('Baixo 4 cordas');

    expect(screen.queryByLabelText(/^Capotraste/)).toBeNull();
    expect(screen.getByText('Modo Baixo: a cifra está no tom que soa, G.')).toBeTruthy();
  });

  it('opens the next sheet already in the Bass mode, on this device', async () => {
    const first = await openSong();
    await chooseInstrument('Baixo 4 cordas');
    await first.unmount();

    await openSong();

    expect(await screen.findByLabelText('Notas do baixo')).toBeTruthy();
  });
});
