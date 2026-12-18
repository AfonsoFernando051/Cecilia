import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { DownloadControl } from '../downloads/download-control';
import { MusicianScreen } from './musician-screen';

const MERCY = 'song-mercy';
const PRESENCE = 'song-presence';
const MORNING = MOCK_IDS.songs.morningLight;

let playlistId = '';

const Screen = ({ item }: { item?: number }) => (
  <MusicianScreen eventId={playlistId} kind="playlist" {...(item ? { initialItem: item } : {})} />
);
const WithDownload = () => (
  <DownloadControl eventId={playlistId} publishedRevision={2} kind="playlist" />
);

async function withSongs(mock: MockApiClient, songIds: string[] = [MERCY, PRESENCE, MORNING]) {
  const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  if (songIds.length > 0) {
    await mock.client.playlists.save(created.id, { name: created.name, songIds, revision: 1 });
  }
  playlistId = created.id;
}

describe('MusicianScreen on a playlist (BR35)', () => {
  it('shows the first song with its position in the playlist, and no moment', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    expect(await screen.findByText('Perdão, Senhor (exemplo)')).toBeTruthy();
    expect(screen.getByText('1 de 3')).toBeTruthy();
    expect(screen.getByText(/Ensaio de sábado/)).toBeTruthy();
    expect(screen.getByText('Playlist')).toBeTruthy();
    expect(screen.getByLabelText('Tom: Am. Escolher outro tom')).toBeTruthy();
  });

  it('goes from song to song up to the edges', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await screen.findByText('Perdão, Senhor (exemplo)');
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText('Presença')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText('3 de 3')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Próxima' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByText('Presença')).toBeTruthy();
  });

  it('keeps the riffs hidden from song to song (BR37)', async () => {
    await renderApp(<Screen />, {
      setup: (mock) => withSongs(mock, [MOCK_IDS.songs.guitarCircle, MERCY]),
    });
    await screen.findByText('Roda de Violão de Exemplo');
    const staff = 'G|-------0-2-0-----|';
    expect(screen.getByText(staff)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await fireEvent(screen.getByLabelText('Mostrar riffs e dedilhados'), 'valueChange', false);
    expect(screen.queryByText(staff)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText('Perdão, Senhor (exemplo)')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Anterior' }));
    expect(screen.getByText('Roda de Violão de Exemplo')).toBeTruthy();

    expect(screen.queryByText(staff)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    expect(screen.getByLabelText('Mostrar riffs e dedilhados')).toHaveProp('value', false);
  });

  it('starts at the requested song', async () => {
    await renderApp(<Screen item={3} />, { setup: (mock) => withSongs(mock) });

    expect(await screen.findByText('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText('3 de 3')).toBeTruthy();
  });

  it('leaves for the page of the playlist when there is nowhere to go back to', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await screen.findByText('Perdão, Senhor (exemplo)');

    await fireEvent.press(screen.getByRole('button', { name: 'Sair do modo músico' }));

    expect(router.replace).toHaveBeenCalledWith(`/playlists/${playlistId}`);
  });

  it('transposes a song for this device only, and goes back to the original key', async () => {
    const { mock } = await renderApp(<Screen item={3} />, { setup: (m) => withSongs(m) });
    await screen.findByText('Luz da Manhã');

    await fireEvent.press(screen.getByLabelText('Tom: G. Escolher outro tom'));
    await fireEvent.press(await screen.findByRole('radio', { name: 'A' }));

    expect(await screen.findByText('E/G#')).toBeTruthy();
    expect(screen.getByText('Tom pessoal (original: G)')).toBeTruthy();
    expect((await mock.client.playlists.get(playlistId)).songs[2]?.originalKey).toBe('G');
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao tom original' }));
    expect(screen.getByText('D/F#')).toBeTruthy();
  });

  it('reads from the server, and from the copy once the playlist is downloaded', async () => {
    await renderApp(
      <>
        <Screen />
        <WithDownload />
      </>,
      { setup: (mock) => withSongs(mock) },
    );
    await screen.findByText('Perdão, Senhor (exemplo)');
    expect(screen.getByText('Lendo do servidor (simulado)')).toBeTruthy();

    await fireEvent.press(await screen.findByLabelText('Baixar playlist (simulado)'));

    expect(await screen.findByText('Cópia baixada')).toBeTruthy();
  });

  it('says the playlist is empty', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock, []) });

    expect(await screen.findByText('Playlist vazia')).toBeTruthy();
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

    expect(await screen.findByText('Playlist não encontrada')).toBeTruthy();
  });
});

it('plays the saved sound key using the positions below the capo', async () => {
  await renderApp(<Screen />, {
    setup: async (mock) => {
      await withSongs(mock, [MORNING]);
      await mock.client.playlists.addSong(playlistId, MORNING, { key: 'A', capo: 2 });
    },
  });
  expect(await screen.findByText('Tom A · Capotraste na 2ª casa · Toque em G')).toBeTruthy();
  expect(screen.getByText('D/F#')).toBeTruthy();
});
