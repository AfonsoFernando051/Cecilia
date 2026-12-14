import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { PlaylistsScreen } from './playlists-screen';

describe('PlaylistsScreen (BR31)', () => {
  it('tells there is no playlist yet', async () => {
    await renderApp(<PlaylistsScreen />);

    expect(await screen.findByText('Nenhuma playlist ainda')).toBeTruthy();
  });

  it('lists the playlists with the count of songs, and opens one', async () => {
    let id = '';
    await renderApp(<PlaylistsScreen />, {
      setup: async (mock) => {
        const created = await mock.client.playlists.create({ name: 'Ensaio de sábado' });
        await mock.client.playlists.addSong(created.id, MOCK_IDS.songs.morningLight);
        id = created.id;
      },
    });

    await fireEvent.press(await screen.findByLabelText('Ensaio de sábado, 1 música'));

    expect(router.push).toHaveBeenCalledWith(`/playlists/${id}`);
  });

  it('creates a playlist from a name and shows it in the list', async () => {
    await renderApp(<PlaylistsScreen />);
    await screen.findByText('Nenhuma playlist ainda');

    await fireEvent.changeText(screen.getByLabelText('Nome da playlist'), 'Missa de domingo');
    await fireEvent.press(screen.getByLabelText('Criar playlist'));

    expect(await screen.findByLabelText('Missa de domingo, 0 músicas')).toBeTruthy();
    expect(screen.queryByText('Nenhuma playlist ainda')).toBeNull();
  });

  it('says why a blank name was refused', async () => {
    await renderApp(<PlaylistsScreen />);
    await screen.findByText('Nenhuma playlist ainda');

    await fireEvent.changeText(screen.getByLabelText('Nome da playlist'), '   ');
    await fireEvent.press(screen.getByLabelText('Criar playlist'));

    await waitFor(() =>
      expect(screen.getByText('O nome da playlist precisa ter de 1 a 80 caracteres.')).toBeTruthy(),
    );
  });

  it('shows an offline state', async () => {
    await renderApp(<PlaylistsScreen />, {
      setup: async (mock) => mock.controls.set({ offline: true }),
    });

    expect(await screen.findByText('Sem conexão')).toBeTruthy();
  });
});
