import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { linkSong, SPOTIFY, YOUTUBE } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;
const title = () => screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

async function library(userId: string = users.ana, links = { youtube: YOUTUBE, spotify: SPOTIFY }) {
  const user = userEvent.setup();
  const view = await renderApp(<SongScreen songId={songs.morningLight} />, {
    setup: async (mock) => {
      await linkSong(mock, songs.morningLight, links);
      await mock.controls.signInAs(userId);
    },
  });
  await title();
  return { ...view, user };
}

describe('listening to a song from the library', () => {
  afterEach(() => vi.restoreAllMocks());

  it('offers each service the song has, with no rehearsal mode', async () => {
    const tab = { opener: null, location: { replace: vi.fn() } };
    vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const { user } = await library(users.bruno);

    await user.click(screen.getByRole('button', { name: 'Abrir no Spotify' }));

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    expect(tab.location.replace).toHaveBeenCalledWith(SPOTIFY);
    expect(screen.queryByRole('checkbox', { name: 'Modo ensaio' })).toBeNull();
  });

  it('shows nothing about listening when the song has no link', async () => {
    await library(users.bruno, { youtube: null, spotify: null } as never);

    expect(screen.queryByRole('button', { name: /^Abrir no / })).toBeNull();
    expect(screen.queryByLabelText('Link do YouTube')).toBeNull();
  });

  it('lets a moderator change the links', async () => {
    const { user, mock } = await library(users.carla);

    await user.clear(screen.getByLabelText('Link do Spotify'));
    await user.click(screen.getByRole('button', { name: 'Salvar links' }));

    expect(await screen.findByText('Links salvos.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Abrir no Spotify' })).toBeNull();
    expect((await mock.client.songs.get(songs.morningLight)).song.links).toEqual({
      youtube: YOUTUBE,
      spotify: null,
    });
  });

  it('tells the moderator what a field accepts', async () => {
    const { user } = await library(users.carla);

    await user.clear(screen.getByLabelText('Link do YouTube'));
    await user.click(screen.getByLabelText('Link do YouTube'));
    await user.paste(SPOTIFY);
    await user.click(screen.getByRole('button', { name: 'Salvar links' }));

    expect(screen.getByText('Use um link https de vídeo do YouTube.')).toBeTruthy();
  });
});
