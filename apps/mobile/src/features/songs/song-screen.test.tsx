import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;

describe('SongScreen', () => {
  it('shows the latest sheet and transposes only the reading', async () => {
    const { mock } = await renderApp(<SongScreen songId={songs.morningLight} />);
    expect(await screen.findByText('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText('2 versões')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Subir meio tom'));

    expect(screen.getByText('Eb/G')).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).latest.originalKey).toBe('G');
  });

  it('does not reveal pending songs to other users', async () => {
    await renderApp(<SongScreen songId={songs.pending} />, { userId: users.bruno });

    expect(await screen.findByText('Não encontrado')).toBeTruthy();
  });

  it('offers a new version to who submitted the song', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Propor nova versão' }));

    expect(router.push).toHaveBeenCalledWith(`/songs/${songs.morningLight}/new-version`);
  });

  it('does not offer a new version to anyone else', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />, { userId: users.bruno });
    await screen.findByText('Luz da Manhã');

    expect(screen.queryByRole('button', { name: 'Propor nova versão' })).toBeNull();
  });

  it('shows the author a proposal waiting for moderation', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />, {
      setup: (mock) =>
        mock.client.songs.proposeVersion(songs.morningLight, {
          chordPro: '[G]Proposta fictícia',
          originalKey: 'G',
        }),
    });

    expect(await screen.findByText('Nova versão em moderação')).toBeTruthy();
    expect(screen.getByText('2 versões')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Propor nova versão' })).toBeNull();
  });
});
