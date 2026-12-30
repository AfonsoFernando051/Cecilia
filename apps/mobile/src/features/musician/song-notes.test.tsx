import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { publishTeamNotes } from '../../test/publish-team-notes';
import { renderApp } from '../../test/render-app';
import { MusicianScreen } from './musician-screen';
import { SongMusicianScreen } from './song-musician-screen';

const { events, songs, users } = MOCK_IDS;

describe('notes in the musician mode (BR71, BR72)', () => {
  it('shows the team notes, with the one for what the person does highlighted', async () => {
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      userId: users.bruno,
      setup: publishTeamNotes,
    });

    const list = within(await screen.findByLabelText('Anotações da equipe'));

    expect(list.getByText('Para você')).toBeTruthy();
    expect(list.getByText(/entra só no refrão/)).toBeTruthy();
    expect(list.getByText(/começa à capela/)).toBeTruthy();
  });

  it('writes a personal note', async () => {
    const { mock } = await renderApp(<SongMusicianScreen songId={songs.morningLight} />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Anotar para mim' }));
    await fireEvent.changeText(screen.getByLabelText('Minha anotação'), 'nota longa');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(await screen.findByText(/nota longa/)).toBeTruthy();
    expect(await mock.client.songNotes.list()).toEqual([
      { songId: songs.morningLight, text: 'nota longa' },
    ]);
  });
});
