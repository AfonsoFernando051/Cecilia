import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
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
});
