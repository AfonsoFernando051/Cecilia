import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { publishTeamNotes } from '../../test/publish-team-notes';
import { renderApp } from '../../test/render-app';
import { MusicianScreen } from './musician-screen';
import { SongMusicianScreen } from './song-musician-screen';

const { events, songs, users } = MOCK_IDS;
const title = () => screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

describe('notes in the musician mode (BR71, BR72)', () => {
  it('shows every team note, with the one for what the person does first', async () => {
    const user = userEvent.setup();
    await renderApp(<MusicianScreen eventId={events.sundayMass} />, {
      userId: users.bruno,
      setup: publishTeamNotes,
    });
    await title();
    await user.click(screen.getByRole('button', { name: 'Mais 1 anotação' }));

    const notes = within(screen.getByRole('list', { name: 'Anotações da equipe' }))
      .getAllByRole('listitem')
      .map((note) => note.textContent);

    expect(notes).toEqual(['Para você · Violão: entra só no refrão', 'Todos: começa à capela']);
  });

  it('writes a personal note that follows the song to another place', async () => {
    const user = userEvent.setup();
    const { mock, unmount } = await renderApp(<MusicianScreen eventId={events.sundayMass} />);
    await title();

    await user.click(await screen.findByRole('button', { name: 'Anotar para mim' }));
    await user.type(screen.getByLabelText('Minha anotação'), 'nota longa');
    await user.click(screen.getByRole('button', { name: 'Salvar anotação' }));

    expect(await screen.findByText('nota longa')).toBeTruthy();
    const kept = await mock.client.songNotes.list();
    expect(kept).toEqual([{ songId: songs.morningLight, text: 'nota longa' }]);
    unmount();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: async ({ client }) => {
        await client.songNotes.save(songs.morningLight, 'nota longa');
      },
    });
    expect(await screen.findByText('nota longa')).toBeTruthy();
  });

  it('reads, without buttons, in the focus mode', async () => {
    const user = userEvent.setup();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: async ({ client }) => {
        await client.songNotes.save(songs.morningLight, 'nota longa');
      },
    });
    await screen.findByRole('button', { name: 'Mudar minha anotação' });

    await user.click(screen.getByRole('button', { name: 'Modo foco' }));

    expect(screen.getByText('nota longa')).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Mudar minha anotação' })).toBeNull(),
    );
  });
});
