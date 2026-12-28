import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;

describe('categories of a song already in the library', () => {
  it('are not edited on its page, not even by a moderator: that goes with a new version', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />, {
      setup: (mock) => mock.controls.signInAs(users.carla),
    });
    await screen.findByText('Luz da Manhã');

    expect(screen.queryByLabelText('Missa')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Salvar marcações' })).toBeNull();
  });
});

describe('SongScreen', () => {
  it('shows the latest sheet and transposes only the reading', async () => {
    const { mock } = await renderApp(<SongScreen songId={songs.morningLight} />);
    expect(await screen.findByText('Luz da Manhã')).toBeTruthy();
    expect(screen.getByText('2 revisões')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Subir meio tom'));

    expect(screen.getByText('Eb/G')).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).latest.originalKey).toBe('G');
  });

  it('draws the chords of the song above the sheet, in the reading key', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);
    await screen.findByText('Luz da Manhã');

    expect(screen.getByLabelText(/^D\/F#: /)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Subir meio tom'));
    expect(screen.getByLabelText(/^Eb\/G: /)).toBeTruthy();
  });

  it('opens a published song in musician mode', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Abrir no modo músico' }));

    expect(router.push).toHaveBeenCalledWith(`/play/song/${songs.morningLight}`);
  });

  it('does not offer musician mode while the song is not published', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);
    await screen.findByText('Em moderação');

    expect(screen.queryByRole('button', { name: 'Abrir no modo músico' })).toBeNull();
  });

  it('opens the page of the artist', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    await fireEvent.press(await screen.findByLabelText('Ver músicas de Grupo Exemplo (fictício)'));

    expect(router.push).toHaveBeenCalledWith('/artists/artist-group-example');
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

  it('offers the moderation a new version of a song without an author (BR06)', async () => {
    await renderApp(<SongScreen songId={songs.guitarCircle} />, { userId: users.carla });

    await fireEvent.press(await screen.findByRole('button', { name: 'Propor nova versão' }));

    expect(router.push).toHaveBeenCalledWith(`/songs/${songs.guitarCircle}/new-version`);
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
    expect(screen.getByText('2 revisões')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Propor nova versão' })).toBeNull();
  });

  it('lets anyone report a published song, asking for a reason', async () => {
    const { mock } = await renderApp(<SongScreen songId={songs.morningLight} />, {
      userId: users.bruno,
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Denunciar música' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }));
    expect(screen.getByText('Informe o motivo.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Motivo da denúncia'), 'Conferir');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }));

    expect(await screen.findByText(/Denúncia enviada/)).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).reportedByMe).toBe(true);
  });

  it('does not offer reports for songs still in moderation', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);
    await screen.findByText('Em moderação');

    expect(screen.queryByRole('button', { name: 'Denunciar música' })).toBeNull();
  });

  it('tells the author why a submission was rejected', async () => {
    await renderApp(<SongScreen songId={songs.pending} />, {
      setup: async (mock) => {
        await mock.controls.signInAs(users.carla);
        await mock.client.moderation.review(songs.pending, `${songs.pending}-v1`, {
          kind: 'reject',
          reason: 'Falta a autorização',
        });
        await mock.controls.signInAs(users.ana);
      },
    });

    expect(await screen.findByText('Recusada')).toBeTruthy();
    expect(screen.getByText('Falta a autorização')).toBeTruthy();
  });
});

describe('the versions of a song (BR58)', () => {
  const openField = async (songId: string) => {
    await renderApp(<SongScreen songId={songId} />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Versões/ }));
  };

  it('lists the other artist, the simplified and the riff, and opens the one chosen', async () => {
    await openField('song-gratitude');

    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.getByRole('radio', { name: / · Principal · Tom G$/ })).toBeChecked();
    await fireEvent.press(screen.getByRole('radio', { name: / · Simplificada · Tom G$/ }));

    expect(router.replace).toHaveBeenCalledWith('/songs/song-gratitude-simplified');
  });

  it('shows only the lyrics, with nothing to transpose, and takes them to the stage', async () => {
    await openField('song-gratitude');

    await fireEvent.press(screen.getByRole('radio', { name: 'Só a letra' }));

    expect(screen.queryByLabelText('Subir meio tom')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir no modo músico' }));
    expect(router.push).toHaveBeenCalledWith('/play/song/song-gratitude?view=lyrics');
  });

  it('marks a version, and says the tab keeps its key', async () => {
    await renderApp(<SongScreen songId="song-gratitude-riff" />);

    expect(await screen.findByText('Versão riff')).toBeTruthy();
    expect(screen.getByText('A tablatura não muda com o tom: está escrita em G.')).toBeTruthy();
  });
});
