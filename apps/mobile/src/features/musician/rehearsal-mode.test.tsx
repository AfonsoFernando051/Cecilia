import { MOCK_IDS } from '@missa/api-client/mock';
import type { EventType } from '@missa/domain';
import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { network } from '../../test/network-mock';
import { publishWithReferences, SPOTIFY, YOUTUBE } from '../../test/rehearsal-setlist';
import { renderApp } from '../../test/render-app';
import { SongScreen } from '../songs/song-screen';
import { MusicianScreen } from './musician-screen';

const toggle = () => screen.getByRole('switch', { name: 'Modo ensaio' });
const turn = (on: boolean) => fireEvent(toggle(), 'valueChange', on);
const action = () => screen.queryByRole('button', { name: /^Abrir no / });
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function open(type: EventType = 'mass') {
  let eventId = '';
  // O ID do retiro só existe depois do `setup`; a tela o recebe por uma função.
  function Reading() {
    return <MusicianScreen eventId={eventId} />;
  }
  await renderApp(<Reading />, {
    setup: async (mock) => {
      eventId = await publishWithReferences(mock, type);
    },
  });
  await screen.findByText('Luz da Manhã');
}

/** No ambiente de teste, `openURL` já é um mock: o histórico passa de um teste a outro. */
const openLink = () => jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined);

describe('rehearsal mode', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each<EventType>(['mass', 'rehearsal', 'retreat'])(
    'shows the reference of a %s setlist only while it is on',
    async (type) => {
      await open(type);
      expect(toggle().props.value).toBe(false);
      expect(action()).toBeNull();

      await turn(true);
      expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();

      await turn(false);
      expect(action()).toBeNull();
    },
  );

  it('keeps the current song when turned on and follows the song while moving', async () => {
    await open();
    await press('Próxima');
    await turn(true);
    expect(screen.getByText('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(action()).toBeNull();

    await press('Próxima');
    expect(toggle().props.value).toBe(true);
    expect(screen.getByRole('button', { name: 'Abrir no Spotify' })).toBeTruthy();

    await turn(false);
    expect(screen.getByText('3 de 3')).toBeTruthy();
  });

  it('opens the link of the song on screen', async () => {
    const opened = openLink();
    await open();
    await turn(true);

    await press('Abrir no YouTube');
    expect(opened).toHaveBeenLastCalledWith(YOUTUBE);

    await press('Próxima');
    await press('Próxima');
    await press('Abrir no Spotify');
    expect(opened).toHaveBeenLastCalledWith(SPOTIFY);
  });

  it('explains a failure to open and keeps the sheet usable', async () => {
    openLink().mockRejectedValueOnce(new Error('no handler'));
    await open();
    await turn(true);

    await press('Abrir no YouTube');

    expect(
      await screen.findByText('Não foi possível abrir o YouTube. Tente de novo.'),
    ).toBeTruthy();
    expect(screen.getByText('D/F#')).toBeTruthy();
    await press('Próxima');
    expect(screen.getByText('Perdão, Senhor (exemplo)')).toBeTruthy();
  });

  it('blocks the action without network and keeps the navigation', async () => {
    const opened = openLink();
    network.state = { isConnected: false, isInternetReachable: false };
    await open();
    await turn(true);

    expect(await screen.findByText('A mídia precisa de internet.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeDisabled();
    await press('Abrir no YouTube');
    expect(opened).not.toHaveBeenCalled();
    await press('Próxima');
    expect(screen.getByText('Perdão, Senhor (exemplo)')).toBeTruthy();
  });

  it('is not offered when reading the song in the library', async () => {
    await renderApp(<SongScreen songId={MOCK_IDS.songs.morningLight} />, {
      setup: (mock) => publishWithReferences(mock, 'mass'),
    });

    await screen.findByText('Luz da Manhã');
    expect(action()).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Modo ensaio' })).toBeNull();
  });
});
