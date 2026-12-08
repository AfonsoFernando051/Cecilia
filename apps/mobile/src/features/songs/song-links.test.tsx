import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { linkSong, SPOTIFY, YOUTUBE } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

/** O que está dentro da área de rolagem da tela. */
function scrollingContent(): string {
  const find = (node: unknown): unknown => {
    if (!node || typeof node !== 'object') return null;
    const { type, children } = node as { type?: string; children?: unknown[] };
    if (type === 'RCTScrollView') return node;
    for (const child of Array.isArray(node) ? node : (children ?? [])) {
      const found = find(child);
      if (found) return found;
    }
    return null;
  };
  const scroll = find(screen.toJSON());
  expect(scroll).toBeTruthy();
  return JSON.stringify(scroll);
}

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

  it('shows nothing about listening when the song has no link', async () => {
    await library(users.bruno, {});

    expect(screen.queryByRole('button', { name: /^Abrir no / })).toBeNull();
    expect(screen.queryByLabelText('Link do YouTube')).toBeNull();
  });

  it('lets a moderator change the links, saying what a field accepts', async () => {
    const { mock } = await library(users.carla);

    await type('Link do YouTube', SPOTIFY);
    await press('Salvar links');
    expect(screen.getByText('Use um link https de vídeo do YouTube.')).toBeTruthy();

    await type('Link do YouTube', YOUTUBE);
    expect(screen.queryByText('Use um link https de vídeo do YouTube.')).toBeNull();
    await type('Link do Spotify', '');
    await press('Salvar links');

    expect(await screen.findByText('Links salvos.')).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).song.links).toEqual({
      youtube: YOUTUBE,
      spotify: null,
    });
  });

  it('keeps the confirmation out of the scrolling area, where it cannot be pushed away', async () => {
    await library(users.carla, {});

    await type('Link do YouTube', YOUTUBE);
    await press('Salvar links');
    await screen.findByText('Links salvos.');

    expect(scrollingContent()).not.toContain('Links salvos.');
    await type('Link do Spotify', SPOTIFY);
    expect(screen.queryByText('Links salvos.')).toBeNull();
  });
});
