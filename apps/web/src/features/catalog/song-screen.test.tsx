import { createMockApiClient, MOCK_IDS } from '@missa/api-client/mock';
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { chordDiagramsRegion, inChordSheet } from '../../test/chord-sheet-queries';
import { LibraryScreen } from './library-screen';
import { SongScreen } from './song-screen';

const { songs, users } = MOCK_IDS;

describe('categories of a song already in the library', () => {
  it('are not edited on its page, not even by a moderator: that goes with a new version', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />, {
      setup: (mock) => mock.controls.signInAs(users.carla),
    });
    await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

    expect(screen.queryByRole('checkbox', { name: 'Missa' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Salvar marcações' })).toBeNull();
  });
});

describe('SongScreen', () => {
  it('leads back to the library it was opened from, on wide screens too', async () => {
    setLocation(`/songs/${songs.morningLight}`, `back=${encodeURIComponent('/songs?theme=mass')}`);
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const back = await screen.findByRole('link', { name: 'Voltar para Biblioteca' });
    expect(back.getAttribute('href')).toBe('/songs?theme=mass');
  });

  it('leads back to the whole library when opened directly, after a search in the same tab', async () => {
    window.history.replaceState(null, '', '/songs?q=senhor&page=2');
    setLocation('/songs', 'q=senhor&page=2');
    await renderApp(<LibraryScreen />);
    await screen.findByRole('list', { name: 'Músicas' });
    cleanup();

    setLocation(`/songs/${songs.morningLight}`);
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const back = await screen.findByRole('link', { name: 'Voltar para Biblioteca' });
    expect(back.getAttribute('href')).toBe('/songs');
  });

  it('opens the musician mode keeping the way back to the library', async () => {
    const back = encodeURIComponent('/songs?q=luz');
    setLocation(`/songs/${songs.morningLight}`, `back=${back}`);
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const play = await screen.findByRole('link', { name: 'Abrir no modo músico' });
    expect(play.getAttribute('href')).toBe(`/play/song/${songs.morningLight}?back=${back}`);
  });

  it('shows the latest chord sheet with its tags and versions', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeTruthy();
    expect(screen.getByText('Entrada')).toBeTruthy();
    expect(screen.getByText('Animação')).toBeTruthy();
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
    expect(screen.getByText('2 revisões')).toBeTruthy();
  });

  it('draws the chords of the song above the chord sheet, in the reading key', async () => {
    const user = userEvent.setup();
    await renderApp(<SongScreen songId={songs.morningLight} />);
    await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

    const region = chordDiagramsRegion();
    expect(region && within(region).getByRole('img', { name: /^D\/F#: / })).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Tom para leitura'), 'A');
    expect(
      within(chordDiagramsRegion() ?? document.body).getByRole('img', { name: /^E\/G#: / }),
    ).toBeTruthy();
  });

  it('opens the song directly in musician mode, without a setlist', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const link = await screen.findByRole('link', { name: 'Abrir no modo músico' });

    expect(link.getAttribute('href')).toBe(`/play/song/${songs.morningLight}`);
  });

  it('does not offer musician mode for a song that is not published', async () => {
    await renderApp(<SongScreen songId={songs.pending} />);
    await screen.findByText('Em moderação');

    expect(screen.queryByRole('link', { name: 'Abrir no modo músico' })).toBeNull();
  });

  it('links the artist name to the page of the artist', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const link = await screen.findByRole('link', { name: /Grupo Exemplo \(fictício\)/ });

    expect(link.getAttribute('href')).toBe('/artists/artist-group-example');
  });

  it('links the artist keeping the way back to the library', async () => {
    const back = encodeURIComponent('/songs?q=luz');
    setLocation(`/songs/${songs.morningLight}`, `back=${back}`);
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const link = await screen.findByRole('link', { name: /Ver músicas de Grupo Exemplo/ });
    expect(link.getAttribute('href')).toBe(`/artists/artist-group-example?back=${back}`);
  });

  it('links each artist of the credit to its own page', async () => {
    const mock = createMockApiClient({ latencyMs: 0 });
    await mock.controls.signInAs(users.ana);
    const submitted = await mock.client.songs.submit({
      title: 'Dueto',
      artists: ['Coro Exemplo (fictício)', 'Dupla Nova'],
      chordPro: '[G]Letra fictícia',
      originalKey: 'G',
      moments: [],
    });

    await renderApp(<SongScreen songId={submitted.id} />, { mock });

    const [choir, duo] = await screen.findAllByRole('link', { name: /Ver músicas de/ });
    expect(choir?.getAttribute('href')).toBe('/artists/artist-choir-example');
    expect(duo?.textContent).toBe('Dupla Nova');
    expect(duo?.getAttribute('href')).toMatch(/^\/artists\/artist-/);
  });

  it('transposes only the reading, not the song', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SongScreen songId={songs.morningLight} />);
    await screen.findByRole('heading', { level: 1 });

    await user.selectOptions(screen.getByLabelText('Tom para leitura'), 'A');

    expect(inChordSheet().getByText('E/G#')).toBeTruthy();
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

  it('offers a new version to who submitted the song', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />);

    const link = await screen.findByRole('link', { name: 'Propor nova versão' });
    expect(link.getAttribute('href')).toBe(`/songs/${songs.morningLight}/new-version`);
  });

  it('offers the moderation a new version of a song without an author (BR06)', async () => {
    await renderApp(<SongScreen songId={songs.guitarCircle} />, { userId: users.carla });

    const link = await screen.findByRole('link', { name: 'Propor nova versão' });
    expect(link.getAttribute('href')).toBe(`/songs/${songs.guitarCircle}/new-version`);
  });

  it('does not offer a new version to anyone else', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />, { userId: users.bruno });
    await screen.findByRole('heading', { level: 1, name: 'Luz da Manhã' });

    expect(screen.queryByRole('link', { name: 'Propor nova versão' })).toBeNull();
  });

  it('shows the author a proposal waiting for moderation, without replacing the published one', async () => {
    await renderApp(<SongScreen songId={songs.morningLight} />, {
      setup: (mock) =>
        mock.client.songs.proposeVersion(songs.morningLight, {
          chordPro: '[G]Proposta fictícia',
          originalKey: 'G',
        }),
    });

    expect(await screen.findByText('Nova versão em moderação')).toBeTruthy();
    expect(screen.getByText('2 revisões')).toBeTruthy();
    // A cifra publicada continua na página, abaixo da proposta.
    expect(screen.getByRole('group', { name: /D\/F#/ })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Propor nova versão' })).toBeNull();
  });

  it('lets anyone report a published song, asking for a reason', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<SongScreen songId={songs.morningLight} />, {
      userId: users.bruno,
    });

    await user.click(await screen.findByRole('button', { name: 'Denunciar música' }));
    await user.click(screen.getByRole('button', { name: 'Enviar denúncia' }));
    expect(screen.getByText('Informe o motivo.')).toBeTruthy();
    await user.type(screen.getByLabelText('Motivo da denúncia'), 'Conferir a autorização');
    await user.click(screen.getByRole('button', { name: 'Enviar denúncia' }));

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
    expect(screen.getByText(/Falta a autorização/)).toBeTruthy();
  });
});

describe('the versions of a song (BR58)', () => {
  const open = async (songId: string, search = '') => {
    setLocation(`/songs/${songId}`, search);
    const user = userEvent.setup();
    await renderApp(<SongScreen songId={songId} />);
    const field = await screen.findByRole('button', { name: /^Versões/ });
    return { user, field };
  };
  const options = async (user: ReturnType<typeof userEvent.setup>, field: HTMLElement) => {
    await user.click(field);
    const dialog = await screen.findByRole('dialog', { name: 'Versões' });
    return within(dialog).getAllByRole('link');
  };

  it('lists the other artist, the simplified, the riff and the lyrics, keeping the way back', async () => {
    const back = `back=${encodeURIComponent('/songs?q=gratidao')}`;
    const { user, field } = await open('song-gratitude', back);
    expect(field.textContent).toMatch(/ · Principal · Tom G$/);

    const links = await options(user, field);

    expect(links[0]?.getAttribute('aria-current')).toBe('true');
    expect(links.map((link) => link.getAttribute('href')).sort()).toEqual([
      `/songs/song-gratitude-choir?${back}`,
      `/songs/song-gratitude-riff?${back}`,
      `/songs/song-gratitude-simplified?${back}`,
      `/songs/song-gratitude?${back}`,
      `/songs/song-gratitude?view=lyrics&${back}`,
    ]);
  });

  it('shows from a version the principal and the others, and marks it', async () => {
    const { user, field } = await open('song-gratitude-riff');

    expect(screen.getByText('Versão riff')).toBeTruthy();
    expect(screen.getByText('A tablatura não muda com o tom: está escrita em G.')).toBeTruthy();
    const links = await options(user, field);
    expect(links[0]?.textContent).toMatch(/Principal/);
    expect(links).toHaveLength(4);
  });

  it('shows only the lyrics, with nothing to transpose, and takes them to the stage', async () => {
    await open('song-gratitude', 'view=lyrics');

    expect(screen.queryByLabelText('Tom para leitura')).toBeNull();
    expect(chordDiagramsRegion()).toBeNull();
    expect(screen.getByRole('link', { name: 'Abrir no modo músico' }).getAttribute('href')).toBe(
      '/play/song/song-gratitude?view=lyrics',
    );
  });

  it('offers no other version when there is none, only the lyrics', async () => {
    const { user, field } = await open(songs.morningLight);

    expect((await options(user, field)).map((link) => link.textContent)).toEqual([
      expect.stringMatching(/ · Principal · Tom /),
      'Só a letra',
    ]);
  });
});
