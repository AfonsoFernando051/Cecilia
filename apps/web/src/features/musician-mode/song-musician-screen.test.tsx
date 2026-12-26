import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { fakeFrames, fakePage } from '../../test/fake-page-scroll';
import { renderApp } from '../../test/render-app';
import { chordDiagramsRegion, inChordSheet } from '../../test/chord-sheet-queries';
import { linkSong, YOUTUBE } from '../../test/linked-songs';
import { NotePlayerProvider } from '../warmup/note-player';
import { SongMusicianScreen } from './song-musician-screen';

const { songs, users } = MOCK_IDS;

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

async function open(songId: string = songs.morningLight) {
  const user = userEvent.setup();
  const view = await renderApp(<SongMusicianScreen songId={songId} />);
  return { ...view, user };
}

describe('SongMusicianScreen (BR28, RF32)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens the published chord sheet in its original key, without setlist navigation', async () => {
    await open();

    expect(await title('Luz da Manhã')).toBeTruthy();
    expect((screen.getByLabelText('Tom') as HTMLSelectElement).value).toBe('G');
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Anterior' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
    expect(within(screen.getByRole('banner')).queryByText(/^\d+ de \d+$/)).toBeNull();
    expect(screen.queryByText(/Tom pessoal/)).toBeNull();
  });

  it('shows a loading state while the song is being read', async () => {
    const { container } = await open();

    expect(container.querySelector('[aria-busy="true"]')?.getAttribute('aria-label')).toBe(
      'Abrindo a música',
    );
    await title('Luz da Manhã');
  });

  it('transposes only the reading and goes back to the original key', async () => {
    const { user, mock } = await open();
    await title('Luz da Manhã');

    await user.selectOptions(screen.getByLabelText('Tom'), 'A');

    expect(inChordSheet().getByText('E/G#')).toBeTruthy();
    expect(screen.getByText('Tom pessoal (original: G)')).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).latest.originalKey).toBe('G');

    await user.click(screen.getByRole('button', { name: 'Voltar ao tom original' }));
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
    expect(screen.queryByText(/Tom pessoal/)).toBeNull();
  });

  it('gives the key that sounds, whatever the capo and the shapes', async () => {
    const play = vi.fn(() => () => undefined);
    const user = userEvent.setup();
    await renderApp(
      <NotePlayerProvider player={{ play }}>
        <SongMusicianScreen songId={songs.morningLight} />
      </NotePlayerProvider>,
    );
    await title('Luz da Manhã');
    await user.selectOptions(screen.getByLabelText('Tom'), 'A');

    await user.click(screen.getByRole('button', { name: 'Dar o tom de Lá maior' }));

    expect(play).toHaveBeenCalledWith([{ notes: [57, 61, 64], seconds: 2 }]);
    expect(screen.getByRole('button', { name: 'Parar o som' })).toBeTruthy();
  });

  it('names the key that sounds with the accidental on the screen', async () => {
    const { user } = await open();
    await title('Luz da Manhã');
    await user.selectOptions(screen.getByLabelText('Tom'), 'Ab');

    expect(screen.getByRole('button', { name: 'Dar o tom de Lá bemol maior' })).toBeTruthy();
  });

  it('adjusts the font size and hides chords', async () => {
    const { user, container } = await open();
    await title('Luz da Manhã');
    const sheet = () => container.querySelector<HTMLElement>('.chord-sheet');
    const before = sheet()?.style.getPropertyValue('--sheet-font-size');

    await user.click(screen.getByRole('button', { name: 'Aumentar fonte' }));
    expect(sheet()?.style.getPropertyValue('--sheet-font-size')).not.toBe(before);

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar acordes' }));
    expect(sheet()?.className).toContain('chords-hidden');
  });

  it('draws the chords above the sheet and hides them with their own switch', async () => {
    const { user } = await open();
    await title('Luz da Manhã');

    expect(chordDiagramsRegion()).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mostrar desenhos dos acordes' }));

    expect(chordDiagramsRegion()).toBeNull();
    expect(inChordSheet().getByText('D/F#')).toBeTruthy();
  });

  it('hides the riffs and fingerpicking with their own switch, keeping the lyrics (BR37)', async () => {
    const { user } = await open(songs.guitarCircle);
    await title('Roda de Violão de Exemplo');
    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    const riffs = () => screen.getByRole('checkbox', { name: 'Mostrar riffs e dedilhados' });
    const staff = 'G|-------0-2-0-----|';

    expect(riffs()).toHaveProperty('checked', true);
    expect(inChordSheet().getByText(staff)).toBeTruthy();
    expect(inChordSheet().getByText('Tab - Riff')).toBeTruthy();

    await user.click(riffs());

    expect(inChordSheet().queryByText(staff)).toBeNull();
    expect(inChordSheet().queryByText('Tab - Riff')).toBeNull();
    expect(inChordSheet().queryByText('Dedilhado - Final')).toBeNull();
    expect(inChordSheet().getByText('Intro')).toBeTruthy();
    expect(inChordSheet().getByRole('group', { name: /Canção de exemplo para a/ })).toBeTruthy();

    await user.click(riffs());
    expect(inChordSheet().getByText(staff)).toBeTruthy();
  });

  it('uses its own theme without changing the app theme', async () => {
    const { user, container } = await open();
    await title('Luz da Manhã');
    const stage = () => container.querySelector<HTMLElement>('[data-testid="stage"]');

    expect(stage()?.className).toContain('dark');
    const appTheme = document.documentElement.className;
    await user.click(screen.getByRole('button', { name: 'Usar tema claro' }));

    expect(stage()?.className).toContain('light');
    expect(stage()?.dataset.canvas).toBe('light');
    expect(document.documentElement.className).toBe(appTheme);
  });

  it('hides the controls in focus mode and brings them back', async () => {
    const { user } = await open();
    await title('Luz da Manhã');

    await user.click(screen.getByRole('button', { name: 'Modo foco' }));
    expect(screen.queryByRole('button', { name: 'Aumentar fonte' })).toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: 'Luz da Manhã' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Mostrar controles' }));
    expect(screen.getByRole('button', { name: 'Aumentar fonte' })).toBeTruthy();
  });

  it('shows the listening links of the song only in rehearsal mode', async () => {
    const user = userEvent.setup();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: (mock) => linkSong(mock, songs.morningLight, { youtube: YOUTUBE }),
    });
    await title('Luz da Manhã');
    expect(screen.queryByRole('button', { name: 'Abrir no YouTube' })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    await user.click(screen.getByRole('checkbox', { name: 'Modo ensaio' }));
    expect(screen.getByRole('button', { name: 'Abrir no YouTube' })).toBeTruthy();

    await user.click(screen.getByRole('checkbox', { name: 'Modo ensaio' }));
    expect(screen.queryByRole('button', { name: 'Abrir no YouTube' })).toBeNull();
  });

  it('opens the tuner with a way back to the same song', async () => {
    await open();
    await title('Luz da Manhã');

    expect(screen.getByRole('link', { name: 'Abrir o afinador' }).getAttribute('href')).toBe(
      `/tuner?back=${encodeURIComponent(`/play/song/${songs.morningLight}`)}`,
    );
  });

  it('leaves for the page of the song', async () => {
    await open();
    await title('Luz da Manhã');

    expect(screen.getByRole('link', { name: 'Sair do modo músico' }).getAttribute('href')).toBe(
      `/songs/${songs.morningLight}`,
    );
  });

  it('keeps the way back to the library when leaving and opening the tuner', async () => {
    const back = encodeURIComponent('/songs?q=luz');
    setLocation(`/play/song/${songs.morningLight}`, `back=${back}`);
    await open();
    await title('Luz da Manhã');

    expect(screen.getByRole('link', { name: 'Sair do modo músico' }).getAttribute('href')).toBe(
      `/songs/${songs.morningLight}?back=${back}`,
    );
    expect(screen.getByRole('link', { name: 'Abrir o afinador' }).getAttribute('href')).toBe(
      `/tuner?back=${encodeURIComponent(`/play/song/${songs.morningLight}?back=${back}`)}`,
    );
  });

  it('keeps the screen awake while open', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    vi.stubGlobal('navigator', { ...navigator, wakeLock: { request } });

    const { unmount } = await open();
    await title('Luz da Manhã');
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));

    await act(async () => unmount());
    await waitFor(() => expect(release).toHaveBeenCalled());
  });

  it('only opens published songs', async () => {
    await open(songs.pending);

    expect(await screen.findByText('Música indisponível')).toBeTruthy();
    expect(
      screen.getByText('O modo músico da Biblioteca só abre músicas publicadas.'),
    ).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
    expect(screen.getByRole('link', { name: 'Voltar à música' }).getAttribute('href')).toBe(
      `/songs/${songs.pending}`,
    );
  });

  it('does not open songs hidden from the person', async () => {
    await renderApp(<SongMusicianScreen songId={songs.pending} />, { userId: users.bruno });

    expect(await screen.findByText('Não encontrado')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  });

  it('explains a failure and reads again on retry', async () => {
    const user = userEvent.setup();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: async ({ client }) => {
        const read = client.songs.get.bind(client.songs);
        let asked = 0;
        client.songs.get = (id) =>
          (asked += 1) === 1 ? Promise.reject(new ApiError('server')) : read(id);
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }));

    expect(await title('Luz da Manhã')).toBeTruthy();
  });
});

describe('auto scroll in the musician mode (BR38)', () => {
  let page: ReturnType<typeof fakePage> | undefined;
  afterEach(() => {
    page?.restore();
    vi.restoreAllMocks();
  });

  async function openScrolling(height?: number) {
    page = fakePage(height);
    const screenFrames = fakeFrames();
    const user = userEvent.setup();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      frames: screenFrames.frames,
    });
    await title('Luz da Manhã');
    const scrolling = () => screen.queryByRole('button', { name: 'Pausar rolagem' }) !== null;
    const toggle = () =>
      user.click(
        screen.getByRole('button', {
          name: scrolling() ? 'Pausar rolagem' : 'Rolar automaticamente',
        }),
      );
    return { user, toggle, scrolling, advance: screenFrames.advance, scrolled: page.scrolled };
  }

  /** Um dedo que pousa em `from` e sai em `to`, na altura da tela. */
  const touch = (from: number, to: number) => {
    const at = (y: number) => ({ touches: [{ clientY: y }], changedTouches: [{ clientY: y }] });
    fireEvent.touchStart(window, at(from));
    if (to !== from) fireEvent.touchMove(window, at(to));
    fireEvent.touchEnd(window, { touches: [], changedTouches: [{ clientY: to }] });
  };

  it('scrolls the song only after the person turns it on, until they pause it', async () => {
    const { toggle, scrolling, advance, scrolled } = await openScrolling();
    expect(scrolling()).toBe(false);
    advance(60);
    expect(scrolled()).toBe(0);

    await toggle();
    advance(60);

    expect(scrolling()).toBe(true);
    expect(scrolled()).toBeGreaterThan(0);
    await toggle();
    const stopped = scrolled();
    advance(60);
    expect(scrolled()).toBe(stopped);
  });

  it('changes the speed one level at a time, within the edges', async () => {
    const { user } = await openScrolling();
    expect(screen.getByText('3 de 5')).toBeTruthy();
    const faster = screen.getByRole('button', { name: 'Rolagem mais rápida' });
    const slower = screen.getByRole('button', { name: 'Rolagem mais lenta' });

    await user.click(faster);
    await user.click(faster);
    expect(screen.getByText('5 de 5')).toBeTruthy();
    expect(faster).toHaveProperty('disabled', true);
    for (let step = 0; step < 4; step += 1) await user.click(slower);
    expect(screen.getByText('1 de 5')).toBeTruthy();
    expect(slower).toHaveProperty('disabled', true);
  });

  it('stops when the person scrolls the page themselves', async () => {
    const { toggle, scrolling } = await openScrolling();

    await toggle();
    fireEvent.wheel(window, { deltaY: 40 });
    expect(scrolling()).toBe(false);

    await toggle();
    fireEvent.keyDown(document.body, { key: 'PageDown' });
    expect(scrolling()).toBe(false);

    await toggle();
    touch(500, 300);
    expect(scrolling()).toBe(false);
  });

  it('keeps scrolling after a tap, as in focus mode', async () => {
    const { toggle, scrolling, advance, scrolled } = await openScrolling();
    await toggle();
    advance(30);

    touch(500, 504);
    const tapped = scrolled();
    advance(30);

    expect(scrolling()).toBe(true);
    expect(scrolled()).toBeGreaterThan(tapped);
  });

  it('waits while the finger rests on the page', async () => {
    const { toggle, advance, scrolled } = await openScrolling();
    await toggle();
    advance(30);

    fireEvent.touchStart(window, { touches: [{ clientY: 500 }] });
    const resting = scrolled();
    advance(60);

    expect(scrolled()).toBe(resting);
  });

  it('turns itself off at the end of the song', async () => {
    const { toggle, scrolling, advance, scrolled } = await openScrolling(window.innerHeight + 30);

    await toggle();
    advance(400);

    expect(scrolling()).toBe(false);
    // O navegador arredonda a posição com zoom: a um pixel do fim, a leitura acabou.
    expect(scrolled()).toBeGreaterThanOrEqual(29);
    expect(scrolled()).toBeLessThanOrEqual(30);
  });
});

describe('the chord diagram on hover, in the musician mode', () => {
  it('shows the diagram of a chord of the sheet under the mouse', async () => {
    const { user } = await open();
    await title('Luz da Manhã');

    const chord = inChordSheet().getAllByText('D/F#')[0];
    if (!chord) throw new Error('acorde não encontrado');
    await user.hover(chord);

    const tooltip = screen.getByRole('tooltip', { hidden: true });
    expect(within(tooltip).getByRole('img', { hidden: true, name: /^D\/F#:/ })).toBeTruthy();
    await user.unhover(chord);
    expect(screen.queryByRole('tooltip', { hidden: true })).toBeNull();
  });
});

describe('SongMusicianScreen: the sheet that was open (BR58)', () => {
  const VIGIL = 'song-vigil-path';

  it('plays the simplified one, says so and goes back to it', async () => {
    setLocation(`/play/song/${VIGIL}`, 'version=simplified');
    await open(VIGIL);
    await title('Caminho de Vigília');

    expect(screen.getByText('Simplificada')).toBeTruthy();
    expect((screen.getByLabelText('Tom') as HTMLSelectElement).value).toBe('C');
    expect(inChordSheet().queryByText('A/C#')).toBeNull();
    expect(
      screen
        .getAllByRole('link')
        .some((link) => link.getAttribute('href') === `/songs/${VIGIL}?version=simplified`),
    ).toBe(true);
  });

  it('shows only the lyrics, without the switches of what is not there', async () => {
    setLocation(`/play/song/${VIGIL}`, 'version=lyrics');
    const { user, container } = await open(VIGIL);
    await title('Caminho de Vigília');

    expect(container.querySelector('.chords-hidden')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ajustes de leitura' }));
    expect(screen.queryByRole('checkbox', { name: 'Mostrar acordes' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Modo ensaio' })).toBeTruthy();
  });
});
