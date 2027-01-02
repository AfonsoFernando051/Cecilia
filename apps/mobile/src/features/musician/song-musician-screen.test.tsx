import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { nativeTheme } from '@missa/design-tokens';
import { fireEvent, screen, within } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { Linking } from 'react-native';
import { fakeFrames, measureSheet } from '../../test/fake-frames';
import { linkSong, YOUTUBE } from '../../test/linked-songs';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { NotePlayerProvider } from '../vocal/note-player';
import { SongMusicianScreen } from './song-musician-screen';

const { songs } = MOCK_IDS;
const open = (songId: string = songs.morningLight) =>
  renderApp(<SongMusicianScreen songId={songId} />);
const ready = () => screen.findByText('Luz da Manhã');
const press = (label: string) => fireEvent.press(screen.getByLabelText(label));

describe('SongMusicianScreen', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens the sheet of the latest version in its original key, without setlist controls', async () => {
    await open();
    await ready();

    expect(screen.getByText('D/F#')).toBeTruthy();
    expect(screen.getByLabelText('Tom: G. Escolher outro tom')).toBeTruthy();
    expect(screen.queryByText(/Tom pessoal/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Anterior' })).toBeNull();
    expect(screen.queryByText(/^\d+ de \d+$/)).toBeNull();
  });

  it('gives the key that sounds, and stops with a second touch', async () => {
    const stop = jest.fn();
    const play = jest.fn(() => stop);
    await renderApp(
      <NotePlayerProvider player={{ play }}>
        <SongMusicianScreen songId={songs.morningLight} />
      </NotePlayerProvider>,
    );
    await ready();

    await press('Dar o tom de Sol maior');
    expect(play).toHaveBeenCalledWith([{ notes: [55, 59, 62], seconds: 2 }]);
    await press('Parar o som');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('names the key that sounds with the accidental on the screen', async () => {
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />);
    await ready();
    await press('Subir meio tom');

    expect(screen.getByRole('button', { name: 'Dar o tom de Lá bemol maior' })).toBeTruthy();
  });

  it('says it is loading while the song is fetched', async () => {
    let release: () => void = () => undefined;
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: async ({ client }) => {
        const read = client.songs.get.bind(client.songs);
        const gate = new Promise<void>((resolve) => (release = resolve));
        client.songs.get = async (id) => {
          await gate;
          return read(id);
        };
      },
    });

    expect(screen.getByLabelText('Abrindo a música')).toBeTruthy();
    release();
    await ready();
    expect(screen.queryByLabelText('Abrindo a música')).toBeNull();
  });

  it('transposes only the reading and goes back to the original key', async () => {
    const { mock } = await open();
    await ready();

    await press('Subir meio tom');
    expect(screen.getByText('Eb/G')).toBeTruthy();
    expect(screen.getByText('Tom pessoal (original: G)')).toBeTruthy();
    expect((await mock.client.songs.get(songs.morningLight)).latest.originalKey).toBe('G');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar ao tom original' }));

    expect(screen.queryByText(/Tom pessoal/)).toBeNull();
    expect(screen.getByText('D/F#')).toBeTruthy();
  });

  it('adjusts the text size and hides the chords', async () => {
    await open();
    await ready();
    await press('Ajustes de leitura');

    await press('Aumentar fonte');
    expect(screen.getByText('D/F#')).toHaveStyle({ fontSize: 20 });
    await fireEvent(screen.getByLabelText('Mostrar acordes'), 'valueChange', false);

    expect(screen.queryByText('D/F#')).toBeNull();
  });

  it('draws the chords above the sheet and hides them with their own switch', async () => {
    await open();
    await ready();
    await press('Ajustes de leitura');

    expect(screen.getByLabelText('Acordes da música')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Mostrar desenhos dos acordes'), 'valueChange', false);

    expect(screen.queryByLabelText('Acordes da música')).toBeNull();
    expect(screen.getByText('D/F#')).toBeTruthy();
  });

  it('hides the riffs and fingerpicking with their own switch, keeping the lyrics (BR37)', async () => {
    await open(songs.guitarCircle);
    await screen.findByText('Roda de Violão de Exemplo');
    await press('Ajustes de leitura');
    const riffs = () => screen.getByLabelText('Mostrar riffs e dedilhados');
    const staff = 'G|-------0-2-0-----|';

    expect(riffs()).toHaveProp('value', true);
    expect(screen.getByText(staff)).toBeTruthy();
    expect(screen.getByText('Tab - Riff')).toBeTruthy();

    await fireEvent(riffs(), 'valueChange', false);

    expect(screen.queryByText(staff)).toBeNull();
    expect(screen.queryByText('Tab - Riff')).toBeNull();
    expect(screen.queryByText('Dedilhado - Final')).toBeNull();
    expect(screen.getByText('Intro')).toBeTruthy();
    expect(screen.getByLabelText(/Canção de exemplo para a/)).toBeTruthy();

    await fireEvent(riffs(), 'valueChange', true);
    expect(screen.getByText(staff)).toBeTruthy();
  });

  it('uses its own theme, dark by default', async () => {
    await open();
    await ready();
    expect(screen.getByTestId('stage')).toHaveStyle({
      backgroundColor: nativeTheme('dark').colors.background,
    });

    await press('Ajustes de leitura');
    await press('Usar tema claro');

    expect(screen.getByTestId('stage')).toHaveStyle({
      backgroundColor: nativeTheme('light').colors.background,
    });
  });

  it('hides the controls in focus mode and brings them back', async () => {
    await open();
    await ready();

    await press('Ajustes de leitura');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no modo foco' }));
    expect(screen.queryByLabelText('Ajustes de leitura')).toBeNull();
    expect(screen.queryByLabelText('Abrir o afinador')).toBeNull();
    expect(screen.getByText('Luz da Manhã')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar controles' }));

    expect(screen.getByLabelText('Ajustes de leitura')).toBeTruthy();
  });

  it('keeps the screen awake and leaves for the page of the song', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await open();
    await ready();

    expect(useKeepAwake).toHaveBeenCalled();
    await press('Sair do modo músico');

    expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.morningLight}`);
  });

  it('goes back in the stack when there is one', async () => {
    await open();
    await ready();

    await press('Sair do modo músico');

    expect(router.back).toHaveBeenCalled();
  });

  it('opens the tuner over the song', async () => {
    await open();
    await ready();

    await press('Abrir o afinador');

    expect(router.push).toHaveBeenCalledWith('/tuner');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows the links of the song only in rehearsal mode', async () => {
    const opened = jest.spyOn(Linking, 'openURL').mockClear().mockResolvedValue(undefined);
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: (mock) => linkSong(mock, songs.morningLight, { youtube: YOUTUBE }),
    });
    await ready();
    await press('Ajustes de leitura');
    const toggle = () => screen.getByRole('switch', { name: 'Modo ensaio' });
    expect(screen.queryByRole('button', { name: /^Abrir no / })).toBeNull();

    await fireEvent(toggle(), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Abrir no YouTube' }));
    expect(opened).toHaveBeenLastCalledWith(YOUTUBE);

    await fireEvent(toggle(), 'valueChange', false);
    expect(screen.queryByRole('button', { name: /^Abrir no / })).toBeNull();
  });

  it('refuses a song that is not published, with a way back to its page', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await open(songs.pending);

    expect(await screen.findByText('Música indisponível')).toBeTruthy();
    expect(
      screen.getByText('O modo músico da Biblioteca só abre músicas publicadas.'),
    ).toBeTruthy();
    expect(screen.queryByTestId('stage')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar à música' }));
    expect(router.replace).toHaveBeenCalledWith(`/songs/${songs.pending}`);
  });

  it('explains a failure and tries again', async () => {
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      setup: async ({ client }) => {
        const read = client.songs.get.bind(client.songs);
        let asked = 0;
        client.songs.get = (id) =>
          (asked += 1) === 1 ? Promise.reject(new ApiError('server')) : read(id);
      },
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }));

    expect(await ready()).toBeTruthy();
    expect(screen.getByLabelText('Tom: G. Escolher outro tom')).toBeTruthy();
  });
});

describe('auto scroll in the musician mode (BR38)', () => {
  afterEach(() => jest.restoreAllMocks());

  async function openScrolling(sizes?: { height?: number; content?: number }) {
    const screenFrames = fakeFrames();
    await renderApp(<SongMusicianScreen songId={songs.morningLight} />, {
      frames: screenFrames.frames,
    });
    await ready();
    const sheet = await measureSheet(sizes);
    const scrolling = () => screen.queryByLabelText('Pausar rolagem') !== null;
    const toggle = () =>
      fireEvent.press(
        screen.getByLabelText(scrolling() ? 'Pausar rolagem' : 'Rolar automaticamente'),
      );
    return { ...sheet, toggle, scrolling, advance: screenFrames.advance };
  }

  /** Um dedo que pousa em `from` e sai em `to`, com a leitura andando `dragged` pixels. */
  async function touch(
    sheet: ReturnType<typeof screen.getByTestId>,
    from: number,
    to: number,
    dragged = 0,
  ) {
    await fireEvent(sheet, 'touchStart', { nativeEvent: { pageY: from } });
    // O Android avisa que começou a arrastar mesmo num toque, se a cifra está andando.
    await fireEvent(sheet, 'scrollBeginDrag', { nativeEvent: { contentOffset: { x: 0, y: 0 } } });
    if (dragged) {
      await fireEvent(sheet, 'scrollEndDrag', {
        nativeEvent: { contentOffset: { x: 0, y: dragged } },
      });
    }
    await fireEvent(sheet, 'touchEnd', { nativeEvent: { pageY: to } });
  }

  it('scrolls the sheet only after the person turns it on, until they pause it', async () => {
    const { toggle, scrolling, advance, scrolled } = await openScrolling();
    expect(scrolling()).toBe(false);
    await advance(60);
    expect(scrolled()).toBe(0);

    await toggle();
    await advance(60);

    expect(scrolling()).toBe(true);
    expect(scrolled()).toBeGreaterThan(0);
    await toggle();
    const stopped = scrolled();
    await advance(60);
    expect(scrolled()).toBe(stopped);
  });

  it('changes the speed one level at a time, in the reading settings', async () => {
    await openScrolling();
    await press('Ajustes de leitura');
    expect(screen.getByLabelText('Velocidade 3 de 5')).toBeTruthy();

    await press('Rolagem mais rápida');
    await press('Rolagem mais rápida');
    expect(screen.getByLabelText('Velocidade 5 de 5')).toBeTruthy();
    expect(screen.getByLabelText('Rolagem mais rápida')).toBeDisabled();
    for (let step = 0; step < 4; step += 1) await press('Rolagem mais lenta');
    expect(screen.getByLabelText('Velocidade 1 de 5')).toBeTruthy();
    expect(screen.getByLabelText('Rolagem mais lenta')).toBeDisabled();
  });

  it('keeps scrolling after a tap on the sheet', async () => {
    const { sheet, toggle, scrolling, advance, scrolled } = await openScrolling();
    await toggle();
    await advance(30);

    await touch(sheet, 400, 404);
    const tapped = scrolled();
    await advance(30);

    expect(scrolling()).toBe(true);
    expect(scrolled()).toBeGreaterThan(tapped);
  });

  it('waits while the finger rests on the sheet', async () => {
    const { sheet, toggle, advance, scrolled } = await openScrolling();
    await toggle();
    await advance(30);

    await fireEvent(sheet, 'touchStart', { nativeEvent: { pageY: 400 } });
    const resting = scrolled();
    await advance(60);

    expect(scrolled()).toBe(resting);
  });

  it('stops when the person drags the sheet', async () => {
    const { sheet, toggle, scrolling, advance, scrolled } = await openScrolling();
    await toggle();
    await advance(30);

    await touch(sheet, 400, 220, 180);
    const dragged = scrolled();
    await advance(60);

    expect(scrolling()).toBe(false);
    expect(scrolled()).toBe(dragged);
  });

  it('continues from where the person left the sheet', async () => {
    const { sheet, toggle, advance, scrolled } = await openScrolling();

    await fireEvent.scroll(sheet, { nativeEvent: { contentOffset: { x: 0, y: 900 } } });
    await toggle();
    await advance(30);

    expect(scrolled()).toBeGreaterThan(900);
  });

  it('turns itself off at the end of the song', async () => {
    const { toggle, scrolling, advance, scrolled } = await openScrolling({
      height: 600,
      content: 630,
    });

    await toggle();
    await advance(400);

    expect(scrolling()).toBe(false);
    expect(scrolled()).toBeGreaterThanOrEqual(29);
    expect(scrolled()).toBeLessThanOrEqual(30);
  });
});

describe('the chord diagram on tap, in the musician mode', () => {
  it('opens the diagram of a chord of the sheet', async () => {
    await open();
    await ready();

    await fireEvent.press(screen.getByText('D/F#'));

    expect(screen.getByRole('header', { name: 'Acorde D/F#' })).toBeTruthy();
    expect(screen.getAllByRole('image', { name: /^D\/F#:/ }).length).toBeGreaterThan(0);
  });
});

describe('the versions in the musician mode (BR58)', () => {
  it('shows only the lyrics, without the capo', async () => {
    await renderApp(<SongMusicianScreen songId="song-gratitude" view="lyrics" />);

    expect(await screen.findByText('Só a letra')).toBeTruthy();
    expect(screen.queryByText('C')).toBeNull();
    expect(screen.queryByLabelText(/[Cc]apotraste/)).toBeNull();
  });

  it('says which version it is, and that the tab keeps its key', async () => {
    await renderApp(<SongMusicianScreen songId="song-gratitude-riff" />);

    expect(await screen.findByText('Versão riff')).toBeTruthy();
    expect(screen.getByText(/A tablatura não muda com o tom/)).toBeTruthy();
  });
});

describe('changing the shape of a chord (BR86)', () => {
  const change = () => screen.getByRole('button', { name: /^Forma \d\/\d de G\./ });
  const diagram = () => String(screen.getByLabelText(/^G: /).props.accessibilityLabel);

  it('draws the next shape, also in the sheet that opens on tap', async () => {
    await open();
    await ready();
    const reference = diagram();

    await fireEvent.press(change());

    expect(await screen.findByRole('button', { name: /^Forma 2\/\d de G\./ })).toBeTruthy();
    const chosen = diagram();
    expect(chosen).not.toBe(reference);
    // A faixa esconde o nome do acorde do leitor de tela: o primeiro à vista é o da cifra.
    const [chord] = within(screen.getByTestId('chord-sheet')).getAllByText('G');
    if (!chord) throw new Error('sem acorde na cifra');
    await fireEvent.press(chord);
    expect(within(screen.getByTestId('chord-preview')).getByLabelText(chosen)).toBeTruthy();
  });
});
