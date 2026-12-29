import { MOCK_IDS } from '@missa/api-client/mock';
import { shareBrands } from '@missa/app-core';
import type { SongLinks } from '@missa/domain';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { linkSong, SPOTIFY, YOUTUBE } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;
const title = () => screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

async function library(
  userId: string = users.ana,
  links: Partial<SongLinks> = { youtube: YOUTUBE, spotify: SPOTIFY },
) {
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

  it('shows the icon of each service beside its name', async () => {
    await library(users.bruno);

    for (const [name, brand] of [
      ['Abrir no YouTube', shareBrands.youtube],
      ['Abrir no Spotify', shareBrands.spotify],
    ] as const) {
      const icon = screen.getByRole('button', { name }).querySelector('svg');
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
      expect(icon?.querySelector('path')?.getAttribute('d')).toBe(brand.path);
    }
  });

  it('shows nothing about listening when the song has no link', async () => {
    await library(users.bruno, {});

    expect(screen.queryByRole('button', { name: /^Abrir no / })).toBeNull();
    expect(screen.queryByLabelText('Link do YouTube')).toBeNull();
  });

  it('offers no link editor on the song page, not even to a moderator', async () => {
    await library(users.carla);

    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();
    expect(screen.queryByLabelText('Link do YouTube')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Salvar links' })).toBeNull();
  });
});
