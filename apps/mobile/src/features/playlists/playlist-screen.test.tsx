import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { PlaylistScreen } from './playlist-screen';

const MERCY = 'song-mercy';
const PRESENCE = 'song-presence';
const MORNING = MOCK_IDS.songs.morningLight;
const MERCY_TITLE = 'Perdão, Senhor (exemplo)';

let playlistId = '';
const Screen = () => <PlaylistScreen playlistId={playlistId} />;

async function withSongs(mock: MockApiClient, songIds: string[] = [MERCY, PRESENCE, MORNING]) {
  const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
  if (songIds.length > 0) {
    await mock.client.playlists.save(created.id, { name: created.name, songIds, revision: 1 });
  }
  playlistId = created.id;
}

/** Os títulos, na ordem em que aparecem na lista da playlist. */
const order = () =>
  screen
    .getAllByTestId('playlist-song')
    .map((row) => String(within(row).getByTestId('playlist-song-title').props.children));

describe('PlaylistScreen (BR33, BR35)', () => {
  it('shows the name and the songs in order, with artist and original key', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    expect(await screen.findByText('Ensaio de sábado')).toBeTruthy();
    expect(screen.getByText('3 músicas')).toBeTruthy();
    expect(order()).toEqual([MERCY_TITLE, 'Presença', 'Luz da Manhã']);
    const last = screen.getAllByTestId('playlist-song')[2];
    if (!last) throw new Error('the third song is missing');
    expect(within(last).getByText(/Tom G/)).toBeTruthy();
  });

  it('opens the musician mode on the playlist, or from a given song', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    await fireEvent.press(await screen.findByLabelText('Abrir no modo músico'));
    expect(router.push).toHaveBeenLastCalledWith(`/play/playlist/${playlistId}`);
    await fireEvent.press(screen.getByLabelText('Tocar a partir de Presença'));
    expect(router.push).toHaveBeenLastCalledWith(`/play/playlist/${playlistId}?item=2`);
  });

  it('creates an event with the playlist', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    await fireEvent.press(await screen.findByLabelText('Criar evento com esta playlist'));

    expect(router.push).toHaveBeenLastCalledWith(`/events/new?playlist=${playlistId}`);
  });

  it('offers no event to who cannot create events in the ministry in use', async () => {
    await renderApp(<Screen />, {
      userId: MOCK_IDS.users.bruno,
      setup: (mock) => withSongs(mock),
    });

    expect(await screen.findByLabelText('Abrir no modo músico')).toBeTruthy();
    expect(screen.queryByLabelText('Criar evento com esta playlist')).toBeNull();
  });

  it('has nothing to play or to turn into an event while it is empty', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock, []) });

    expect(await screen.findByText(/Esta playlist está vazia/)).toBeTruthy();
    expect(screen.queryByLabelText('Abrir no modo músico')).toBeNull();
    expect(screen.queryByLabelText('Criar evento com esta playlist')).toBeNull();
  });

  it('adds a song found in the Library to the end of the playlist', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock, [MERCY]) });
    await screen.findByText('Ensaio de sábado');

    await fireEvent.changeText(screen.getByLabelText('Buscar na Biblioteca'), 'Luz da');
    await fireEvent.press(await screen.findByLabelText('Adicionar Luz da Manhã'));

    await waitFor(() => expect(order()).toHaveLength(2));
    expect(order()[1]).toBe('Luz da Manhã');
    expect(await screen.findByText('Já está na playlist')).toBeTruthy();
  });

  it('moves a song up and down, and cannot move past the edges', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await screen.findByText('Ensaio de sábado');

    await fireEvent.press(screen.getByLabelText('Subir Luz da Manhã'));
    await waitFor(() => expect(order()[1]).toBe('Luz da Manhã'));
    await fireEvent.press(screen.getByLabelText(`Descer ${MERCY_TITLE}`));
    await waitFor(() => expect(order()[0]).toBe('Luz da Manhã'));

    expect(screen.getByLabelText('Subir Luz da Manhã').props.accessibilityState?.disabled).toBe(
      true,
    );
  });

  it('takes a song out of the playlist, not out of the Library', async () => {
    const { mock } = await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await screen.findByText('Ensaio de sábado');

    await fireEvent.press(screen.getByLabelText('Tirar Presença da playlist'));

    await waitFor(() => expect(order()).toHaveLength(2));
    expect((await mock.client.songs.get(PRESENCE)).song.status).toBe('published');
  });

  it('renames the playlist', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await screen.findByText('Ensaio de sábado');

    await fireEvent.press(screen.getByLabelText('Renomear'));
    await fireEvent.changeText(screen.getByLabelText('Novo nome da playlist'), 'Adoração');
    await fireEvent.press(screen.getByLabelText('Salvar nome'));

    expect(await screen.findByText('Adoração')).toBeTruthy();
    expect(screen.queryByLabelText('Novo nome da playlist')).toBeNull();
  });

  it('deletes the playlist after asking, and goes back to the list', async () => {
    const { mock } = await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });
    await screen.findByText('Ensaio de sábado');

    await fireEvent.press(screen.getByLabelText('Excluir playlist'));
    expect(
      screen.getByText(
        'Excluir a playlist "Ensaio de sábado"? As músicas continuam na Biblioteca.',
      ),
    ).toBeTruthy();
    expect(await mock.client.playlists.list()).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText('Excluir'));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/playlists'));
    expect(await mock.client.playlists.list()).toEqual([]);
  });

  it('downloads the playlist to use it without a connection (BR36)', async () => {
    await renderApp(<Screen />, { setup: (mock) => withSongs(mock) });

    await fireEvent.press(await screen.findByLabelText('Baixar playlist (simulado)'));

    expect(await screen.findByText(/Baixado · revisão 2/)).toBeTruthy();
  });

  it('does not show a playlist that is not the account’s', async () => {
    await renderApp(<Screen />, {
      userId: MOCK_IDS.users.bruno,
      setup: async (mock) => {
        await mock.controls.signInAs(MOCK_IDS.users.ana);
        await withSongs(mock);
        await mock.controls.signInAs(MOCK_IDS.users.bruno);
      },
    });

    expect(await screen.findByText('Não encontrado')).toBeTruthy();
    expect(screen.queryByText('Ensaio de sábado')).toBeNull();
  });
});

it('edits the capo of an existing item without duplicating it', async () => {
  const { mock } = await renderApp(<Screen />, { setup: (mock) => withSongs(mock, [MORNING]) });
  await fireEvent.press(await screen.findByText('Tom e capotraste'));
  await fireEvent.press(screen.getByText('Sem capotraste'));
  await fireEvent.press(screen.getByText('2ª casa'));
  await fireEvent.press(screen.getByText('Salvar ajuste'));
  await waitFor(async () =>
    expect((await mock.client.playlists.get(playlistId)).songs.map((s) => s.arrangement)).toEqual([
      { key: 'G', capo: 2 },
    ]),
  );
});
