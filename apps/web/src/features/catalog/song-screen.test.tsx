import { MOCK_IDS } from '@missa/api-client/mock';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;

describe('SongScreen', () => {
  it('shows the latest chord sheet with its tags and versions', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeTruthy();
    expect(screen.getByText('Entrada')).toBeTruthy();
    expect(screen.getByText('D/F#')).toBeTruthy();
    expect(screen.getByText('2 versões')).toBeTruthy();
  });

  it('transposes only the reading, not the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SongScreen songId={songs.morningLight} />);
    await screen.findByRole('heading', { level: 1 });

    await user.selectOptions(screen.getByLabelText('Tom para leitura'), 'A');

    expect(screen.getByText('E/G#')).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).latest.originalKey).toBe('G');
  });

  it('flags a submission in moderation to its author', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);

    expect(await screen.findByText('Em moderação')).toBeTruthy();
  });

  it('does not reveal pending songs to other users', async () => {
    await renderApp(<SongScreen songId={songs.pending} />, { userId: users.bruno });

    expect(await screen.findByText('Não encontrado')).toBeTruthy();
  });
});
