import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs } = MOCK_IDS;

async function open(playlistName?: string, songId: string = songs.morningLight) {
  const view = await renderApp(<SongScreen songId={songId} />, {
    setup: async (mock) => {
      if (playlistName) await mock.client.playlists.create({ name: playlistName });
    },
  });
  await screen.findByText(songId === songs.morningLight ? 'Luz da Manhã' : /./);
  return view;
}

describe('adding a song to a playlist from its page (BR33)', () => {
  it('adds the song to a playlist of the account, at its end', async () => {
    const { mock } = await open('Ensaio de sábado');
    const [playlist] = await mock.client.playlists.list();
    if (!playlist) throw new Error('the playlist was not created');

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar à playlist' }));
    await fireEvent.press(await screen.findByRole('button', { name: /Ensaio de sábado/ }));

    expect(await screen.findByText('Adicionada a "Ensaio de sábado".')).toBeTruthy();
    expect((await mock.client.playlists.get(playlist.id)).songs.map((s) => s.songId)).toEqual([
      songs.morningLight,
    ]);
  });

  it('creates a playlist with the song when there is none yet', async () => {
    const { mock } = await open();

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar à playlist' }));
    expect(await screen.findByText('Você ainda não tem playlists.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Nome da playlist'), 'Nova');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar e adicionar' }));

    expect(await screen.findByText('Adicionada a "Nova".')).toBeTruthy();
    expect(await mock.client.playlists.list()).toMatchObject([{ name: 'Nova', songCount: 1 }]);
  });

  it('says why a blank name was refused', async () => {
    await open();

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar à playlist' }));
    await fireEvent.changeText(await screen.findByLabelText('Nome da playlist'), '  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar e adicionar' }));

    expect(
      await screen.findByText('O nome da playlist precisa ter de 1 a 80 caracteres.'),
    ).toBeTruthy();
  });

  it('is not offered for a song that is not published', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);

    await screen.findByText(/aguardando|Aguardando|Pendente|pendente/i);
    expect(screen.queryByRole('button', { name: 'Adicionar à playlist' })).toBeNull();
  });
});

it('displays G shapes for A with capo 2 and saves both choices', async () => {
  const { mock } = await open('Capo');
  await fireEvent.press(screen.getByLabelText('Subir meio tom'));
  await fireEvent.press(screen.getByLabelText('Subir meio tom'));
  await fireEvent.press(screen.getByText('Sem capotraste'));
  await fireEvent.press(screen.getByText('2ª casa'));
  expect(screen.getByText('D/F#')).toBeTruthy();
  await fireEvent.press(screen.getByText('Adicionar à playlist'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Capo' }));

  await screen.findByText('Adicionada a "Capo".');
  const [playlist] = await mock.client.playlists.list();
  if (!playlist) throw new Error('Missing playlist');
  const saved = await mock.client.playlists.get(playlist.id);
  expect(saved.songs[0]?.arrangement).toEqual({ key: 'A', capo: 2 });
  const pkg = await mock.client.playlists.offlinePackage(playlist.id);
  expect(pkg.manifest.items[0]).toMatchObject({ eventKey: 'A', capo: 2 });
});
