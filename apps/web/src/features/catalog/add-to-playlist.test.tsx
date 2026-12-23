import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { inChordSheet, chordDiagramsRegion } from '../../test/chord-sheet-queries';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';
import { chooseCapo } from '../../test/choose-capo';

const { songs } = MOCK_IDS;

async function open(playlistName?: string) {
  const user = userEvent.setup();
  const view = await renderApp(<SongScreen songId={songs.morningLight} />, {
    setup: async (mock) => {
      if (playlistName) await mock.client.playlists.create({ name: playlistName });
    },
  });
  await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });
  return { ...view, user };
}

describe('adding a song to a playlist from its page (BR33)', () => {
  it('adds the song to a playlist of the account, at its end', async () => {
    const { user, mock } = await open('Ensaio de sábado');
    const [playlist] = await mock.client.playlists.list();
    if (!playlist) throw new Error('the playlist was not created');

    await user.click(screen.getByRole('button', { name: 'Adicionar à playlist' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('button', { name: /Ensaio de sábado/ }));

    expect(await within(dialog).findByText('Adicionada a "Ensaio de sábado".')).toBeTruthy();
    expect((await mock.client.playlists.get(playlist.id)).songs.map((s) => s.songId)).toEqual([
      songs.morningLight,
    ]);
  });

  it('creates a playlist with the song when there is none yet', async () => {
    const { user, mock } = await open();

    await user.click(screen.getByRole('button', { name: 'Adicionar à playlist' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Você ainda não tem playlists.')).toBeTruthy();
    await user.type(within(dialog).getByLabelText('Nome da playlist'), 'Nova');
    await user.click(within(dialog).getByRole('button', { name: 'Criar e adicionar' }));

    expect(await within(dialog).findByText('Adicionada a "Nova".')).toBeTruthy();
    expect(await mock.client.playlists.list()).toMatchObject([{ name: 'Nova', songCount: 1 }]);
  });

  it('says why a blank name was refused', async () => {
    const { user } = await open();

    await user.click(screen.getByRole('button', { name: 'Adicionar à playlist' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(await within(dialog).findByLabelText('Nome da playlist'), '  ');
    await user.click(within(dialog).getByRole('button', { name: 'Criar e adicionar' }));

    expect(await within(dialog).findByRole('alert')).toBeTruthy();
  });

  it('is not offered for a song that is not published', async () => {
    await renderApp(<SongScreen songId={songs.pending} />, {});

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: 'Adicionar à playlist' })).toBeNull();
  });
});

it('displays G shapes for A with capo 2 and saves both choices', async () => {
  const { user, mock } = await open('Capo');
  await user.selectOptions(screen.getByLabelText('Tom para leitura'), 'A');
  await chooseCapo(user, 'Capotraste', 2);
  expect(inChordSheet().getByText('D/F#')).toBeTruthy();
  expect(chordDiagramsRegion()?.textContent).toContain('D/F#');
  await user.click(screen.getByRole('button', { name: 'Adicionar à playlist' }));
  await user.click(await screen.findByRole('button', { name: /Capo/ }));

  await screen.findByText('Adicionada a "Capo".');
  const [playlist] = await mock.client.playlists.list();
  if (!playlist) throw new Error('Missing playlist');
  const saved = await mock.client.playlists.get(playlist.id);
  expect(saved.songs[0]?.arrangement).toEqual({ key: 'A', capo: 2 });
  const pkg = await mock.client.playlists.offlinePackage(playlist.id);
  expect(pkg.manifest.items[0]).toMatchObject({ eventKey: 'A', capo: 2 });
});
