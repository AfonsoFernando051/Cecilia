import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { linkSong, SPOTIFY, YOUTUBE } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

async function library(
  userId: string = users.ana,
  links: { youtube?: string; spotify?: string } = { youtube: YOUTUBE, spotify: SPOTIFY },
) {
  const view = await renderApp(<SongScreen songId={songs.morningLight} />, {
    setup: async (mock) => {
      await linkSong(mock, songs.morningLight, links);
      await mock.controls.signInAs(userId);
    },
  });
  await screen.findByText('Luz da Manhã');
  return view;
}

describe('listening to a song from the library', () => {
  afterEach(() => jest.restoreAllMocks());

  it('offers each service the song has, with no rehearsal mode', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined);
    await library(users.bruno);

    await press('Abrir no Spotify');

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    expect(opened).toHaveBeenCalledWith(SPOTIFY);
    expect(screen.queryByRole('switch', { name: 'Modo ensaio' })).toBeNull();
  });

  it('shows the icon of each service beside its name', async () => {
    await library(users.bruno);

    for (const [name, brand] of [
      ['Abrir no YouTube', 'youtube'],
      ['Abrir no Spotify', 'spotify'],
    ] as const) {
      const button = screen.getByRole('button', { name });
      expect(within(button).getByTestId(`brand-${brand}`)).toBeTruthy();
    }
  });

  it('shows nothing about listening when the song has no link', async () => {
    await library(users.bruno, {});

    expect(screen.queryByRole('button', { name: /^Abrir no (YouTube|Spotify)$/ })).toBeNull();
    expect(screen.queryByLabelText('Link do YouTube')).toBeNull();
  });

  it('offers no link editor on the song page, not even to a moderator', async () => {
    await library(users.carla);

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    expect(screen.queryByLabelText('Link do YouTube')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Salvar links' })).toBeNull();
  });
});
