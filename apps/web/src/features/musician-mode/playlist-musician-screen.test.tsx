import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { inChordSheet } from '../../test/chord-sheet-queries';
import { keyButton, openKeyPanel } from '../../test/open-key-panel';
import { renderApp } from '../../test/render-app';
import { DownloadControl } from '../downloads/download-control';
import { MusicianScreen } from './musician-screen';

const MERCY = 'song-mercy';
const PRESENCE = 'song-presence';
const MORNING = MOCK_IDS.songs.morningLight;

let playlistId = '';

const Screen = ({ item }: { item?: number }) => (
  <MusicianScreen eventId={playlistId} kind="playlist" {...(item ? { initialItem: item } : {})} />
);

async function withSongs(mock: MockApiClient, songIds: string[] = [MERCY, PRESENCE, MORNING]) {
  const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  if (songIds.length > 0) {
    await mock.client.playlists.save(created.id, { name: created.name, songIds, revision: 1 });
  }
  playlistId = created.id;
}

const WithDownload = () => (
  <DownloadControl eventId={playlistId} publishedRevision={2} kind="playlist" />
);

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('MusicianScreen on a playlist (BR35)', () => {
  it('shows the first song with its position in the playlist', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    expect(await title('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(screen.getByText('1 de 3')).toBeTruthy();
    expect(screen.getByText('Ensaio de sábado')).toBeTruthy();
    expect(screen.getByText('Playlist')).toBeTruthy();
    expect((await keyButton()).textContent).toBe('Tom Am');
  });

  it('goes from song to song with the buttons and the arrow keys, up to the edges', async () => {
    const user = userEvent.setup();
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await title('Perdão, Senhor (exemplo)');

    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveProperty('disabled', true);
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(await title('Presença')).toBeTruthy();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(await title('Luz da Manhã')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próxima' })).toHaveProperty('disabled', true);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(await title('Presença')).toBeTruthy();
  });

  it('keeps the riffs hidden from song to song (BR37)', async () => {
    const user = userEvent.setup();
    await renderApp(<Screen />, {
      setup: (mock) => withSongs(mock, [MOCK_IDS.songs.guitarCircle, MERCY]),
    });
    await title('Roda de Violão de Exemplo');
    const staff = 'G|-------0-2-0-----|';
    expect(inChordSheet().getByText(staff)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar riffs e dedilhados' }));
    expect(inChordSheet().queryByText(staff)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Próxima' }));
    await title('Perdão, Senhor (exemplo)');
    await user.click(screen.getByRole('button', { name: 'Anterior' }));
    await title('Roda de Violão de Exemplo');

    expect(inChordSheet().queryByText(staff)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    expect(screen.getByRole('checkbox', { name: 'Mostrar riffs e dedilhados' })).toHaveProperty(
      'checked',
      false,
    );
  });

  it('starts at the requested song', async () => {
    await renderApp(<Screen item={3} />, { setup: (mock) => withSongs(mock) });

    expect(await title('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText('3 de 3')).toBeTruthy();
  });

  it('leaves for the page of the playlist', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await title('Perdão, Senhor (exemplo)');

    const exit = screen.getByRole('link', { name: 'Sair do modo músico' });
    expect(exit.getAttribute('href')).toBe(`/playlists/${playlistId}`);
  });

  it('transposes a song for this device only, and goes back to the original key', async () => {
    const user = userEvent.setup();
    const rendered = await renderApp(<Screen item={3} />, { setup: (mock) => withSongs(mock) });
    await title('Luz da Manhã');

    await openKeyPanel(user);
    await user.selectOptions(screen.getByLabelText('Tom'), 'A');

    expect(inChordSheet().getByText('E/G#')).toBeTruthy();
    expect(screen.getByText('Tom pessoal (original: G)')).toBeTruthy();
    expect((await rendered.mock.client.playlists.get(playlistId)).songs[2]?.originalKey).toBe('G');

    await user.click(screen.getByRole('button', { name: 'Voltar ao tom original' }));
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
  });

  it('reads from the server, and from the copy once the playlist is downloaded', async () => {
    const user = userEvent.setup();
    await renderApp(
      <>
        <Screen />
        <WithDownload />
      </>,
      { setup: (mock) => withSongs(mock) },
    );
    await title('Perdão, Senhor (exemplo)');
    expect(screen.getByText('Lendo do servidor (simulado)')).toBeTruthy();

    await user.click(await screen.findByRole('button', { name: 'Baixar playlist (simulado)' }));

    expect(await screen.findByText('Cópia baixada')).toBeTruthy();
  });

  it('says the playlist is empty, with the way back', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock, []) });

    expect(await screen.findByText('Playlist vazia')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Voltar à playlist' }).getAttribute('href')).toBe(
      `/playlists/${playlistId}`,
    );
  });

  it('says a playlist of someone else was not found', async () => {
    await renderApp(<Screen />, {
      userId: MOCK_IDS.users.bruno,
      setup: async (mock) => {
        await mock.controls.signInAs(MOCK_IDS.users.ana);
        await withSongs(mock);
        await mock.controls.signInAs(MOCK_IDS.users.bruno);
      },
    });

    await waitFor(() => expect(screen.getByText('Playlist não encontrada')).toBeTruthy());
  });
});

it('plays the saved sound key using the positions below the capo', async () => {
  const user = userEvent.setup();
  await renderApp(<Screen />, {
    setup: async (mock) => {
      await withSongs(mock, [MORNING]);
      await mock.client.playlists.addSong(playlistId, MORNING, { key: 'A', capo: 2 });
    },
  });
  expect(await screen.findByText('Capo 2')).toBeTruthy();
  await openKeyPanel(user);
  expect(await screen.findByText('Tom A · Capotraste na 2ª casa · Toque em G')).toBeTruthy();
  expect(inChordSheet().getByText('D/F#')).toBeTruthy();
});
