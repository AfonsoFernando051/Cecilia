import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { LibraryScreen } from './library-screen';

const SEARCH = 'Buscar por título ou artista';
const CATEGORIES = [
  'Missa',
  'Animação',
  'Adoração',
  'Momentos',
  'Espírito Santo',
  'Nossa Senhora',
  'Resenha/Fraternidade',
];
const section = (id: string) => within(screen.getByTestId(id));
const labels = (elements: { props: { accessibilityLabel?: string } }[]) =>
  elements.map((element) => element.props.accessibilityLabel);
const toggles = (group: string) => section(group).getAllByRole('togglebutton');
const toggle = (group: string, name: string) =>
  section(group).getByRole('togglebutton', { name: new RegExp(`^${name}$`) });
const checked = (group: string) =>
  labels(toggles(group).filter((button) => button.props.accessibilityState?.checked));
const songs = () => section('library-songs').getAllByRole('button');

async function openMassMoment(name: string) {
  await screen.findByTestId('library-moments');
  await fireEvent.press(await section('library-moments').findByRole('button', { name }));
}

describe('LibraryScreen: discovery', () => {
  it('opens with the search, the categories and no list of the whole catalog', async () => {
    await renderApp(<LibraryScreen />);

    expect(screen.getByLabelText(SEARCH)).toBeTruthy();
    expect(labels(section('library-categories').getAllByRole('button'))).toEqual(CATEGORIES);
    expect(screen.queryByTestId('library-songs')).toBeNull();
  });

  it('puts the name of a half-width category under its icon, where a long word fits whole', async () => {
    await renderApp(<LibraryScreen />);
    const tile = (name: string) => section('library-categories').getByRole('button', { name });

    // Ao lado do ícone, "Fraternidade" não cabia e quebrava no meio, no celular (DEM-079).
    expect(tile('Resenha/Fraternidade')).toHaveStyle({ flexDirection: 'column' });
    expect(tile('Animação')).toHaveStyle({ flexDirection: 'column' });
    // A Missa ocupa a linha inteira, e o nome cabe ao lado do ícone.
    expect(tile('Missa')).toHaveStyle({ flexDirection: 'row' });
  });

  it('offers to contribute a chord sheet', async () => {
    await renderApp(<LibraryScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Contribuir com cifra' }));

    expect(router.push).toHaveBeenCalledWith('/songs/new');
  });

  it('shortcuts only the Mass moments that have songs, and opens their results', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-moments');

    // O catálogo fictício não tem música para o Salmo.
    expect(section('library-moments').queryByRole('button', { name: 'Salmo' })).toBeNull();
    await openMassMoment('Ofertório');

    expect(await screen.findByLabelText(/^Pão e Vinho,/)).toBeTruthy();
    expect(checked('library-filter-theme')).toEqual(['Missa']);
    expect(checked('library-filter-moment')).toEqual(['Ofertório']);
  });

  it('shortcuts every liturgical season of the Mass, the same ones its results offer', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-seasons');

    expect(labels(section('library-seasons').getAllByRole('button'))).toEqual([
      'Advento',
      'Natal',
      'Tempo Comum',
      'Quaresma',
      'Tríduo Pascal',
      'Tempo Pascal',
    ]);
    await fireEvent.press(section('library-seasons').getByRole('button', { name: 'Advento' }));

    expect(await screen.findByLabelText(/^Caminho de Vigília,/)).toBeTruthy();
    expect(screen.getByLabelText(/^Esperança que Vem,/)).toBeTruthy();
    expect(checked('library-filter-season')).toEqual(['Advento']);
  });

  it('leaves the Mass shortcuts out when the catalog has no Mass song', async () => {
    await renderApp(<LibraryScreen />, {
      setup: async (mock) => {
        const { songs: catalog } = mock.client;
        const search = catalog.search.bind(catalog);
        catalog.search = async (input) =>
          input.theme === 'mass'
            ? { ...(await search(input)), items: [], total: 0 }
            : search(input);
      },
    });

    expect(await screen.findByTestId('library-selection-adoration')).toBeTruthy();
    expect(screen.queryByTestId('library-seasons')).toBeNull();
    expect(screen.queryByTestId('library-moments')).toBeNull();
    expect(screen.queryByTestId('library-selection-mass')).toBeNull();
  });

  it('shows a short selection of the Mass and of the Adoration, each leading to its list', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-selection-mass');

    expect(section('library-selection-mass').getAllByRole('button').length).toBeLessThanOrEqual(5);
    expect(section('library-selection-adoration').getAllByRole('button')).toHaveLength(5);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver todas de Adoração' }));

    expect(await screen.findByLabelText(/^Presença,/)).toBeTruthy();
    expect(checked('library-filter-theme')).toEqual(['Adoração']);
  });

  it('opens a song of a selection', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-selection-mass');

    const [first] = section('library-selection-mass').getAllByRole('button');
    if (!first) throw new Error('A seleção da Missa está vazia.');
    await fireEvent.press(first);

    expect(router.push).toHaveBeenCalledWith(expect.stringMatching(/^\/songs\/[^/]+$/));
  });

  it('leads to the paginated list of the whole catalog', async () => {
    await renderApp(<LibraryScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Ver todas as 20 músicas' }));

    expect(await screen.findByText('Todas as músicas')).toBeTruthy();
    await waitFor(() => expect(songs()).toHaveLength(10));
    expect(screen.getByText('Página 1 de 2')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Explorar a Biblioteca' })).toBeTruthy();
  });

  it('says the catalog is empty instead of showing empty sections', async () => {
    await renderApp(<LibraryScreen />, {
      setup: async (mock) => mock.controls.set({ emptyCatalog: true }),
    });

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    expect(screen.queryByTestId('library-moments')).toBeNull();
    expect(screen.queryByTestId('library-seasons')).toBeNull();
    expect(screen.queryByTestId('library-selection-mass')).toBeNull();
  });

  it('offers to try again when the discovery fails', async () => {
    await renderApp(<LibraryScreen />, {
      setup: async (mock) => mock.controls.set({ failNext: 'server' }),
    });

    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }));

    expect(await screen.findByTestId('library-selection-mass')).toBeTruthy();
  });
});

describe('LibraryScreen: results', () => {
  it('gives the results the screen while searching, ignoring accents', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-selection-mass');

    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'comunhao');

    // A seleção da Missa também a mostra: espera a lista dos resultados.
    await screen.findByTestId('library-songs');
    await waitFor(() => expect(songs()).toHaveLength(1));
    expect(
      within(screen.getByTestId('library-songs')).getByLabelText(/^Comunhão Serena,/),
    ).toBeTruthy();
    expect(screen.queryByTestId('library-categories')).toBeNull();
    expect(screen.getByText('Resultados')).toBeTruthy();
    expect(screen.getByText('1 música')).toBeTruthy();
  });

  it('opens each result', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'vigilia');

    await fireEvent.press(await screen.findByLabelText(/^Caminho de Vigília,/));

    expect(router.push).toHaveBeenCalledWith('/songs/song-vigil-path');
  });

  it('reads each song in one line, with the key and, from the second, the version', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'luz da manha');

    const row = await screen.findByLabelText(/^Luz da Manhã,/);

    expect(row.props.accessibilityLabel).toMatch(/, Tom [A-G][#b]?m?, Revisão 2$/);
    expect(within(row).getByText('Revisão 2')).toBeTruthy();
  });

  it('names the categories of each song in its line', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'vigilia');

    expect(
      await screen.findByLabelText(/^Caminho de Vigília,.*Missa, Espírito Santo, Tom/),
    ).toBeTruthy();
  });

  it('moves between pages', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver todas as 20 músicas' }));
    await screen.findByText('Página 1 de 2');
    expect(
      screen.getByRole('button', { name: 'Página anterior' }).props.accessibilityState,
    ).toEqual(expect.objectContaining({ disabled: true }));

    await fireEvent.press(screen.getByRole('button', { name: 'Próxima página' }));

    expect(await screen.findByText('Página 2 de 2')).toBeTruthy();
    await waitFor(() => expect(songs()).toHaveLength(10));
  });

  it('shows no pagination when the results fit on one page', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'vigilia');
    await screen.findByLabelText(/^Caminho de Vigília,/);

    expect(screen.queryByRole('button', { name: 'Próxima página' })).toBeNull();
  });

  it('keeps the categories as the buttons of the discovery, with no list of options', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Animação' }));
    await screen.findByTestId('library-songs');

    expect(labels(toggles('library-filter-theme'))).toEqual(CATEGORIES);
    expect(checked('library-filter-theme')).toEqual(['Animação']);
    await fireEvent.press(toggle('library-filter-theme', 'Adoração'));

    expect(await screen.findByLabelText(/^Presença,/)).toBeTruthy();
    expect(checked('library-filter-theme')).toEqual(['Adoração']);
  });

  it('removes one filter at a time, by choosing it again', async () => {
    await renderApp(<LibraryScreen />);
    await openMassMoment('Ofertório');
    await screen.findByLabelText(/^Pão e Vinho,/);

    await fireEvent.press(toggle('library-filter-moment', 'Ofertório'));

    await waitFor(() => expect(checked('library-filter-moment')).toEqual([]));
    expect(checked('library-filter-theme')).toEqual(['Missa']);
    await fireEvent.press(toggle('library-filter-theme', 'Missa'));
    // Sem filtro nenhum, a Biblioteca volta à descoberta.
    expect(await screen.findByTestId('library-categories')).toBeTruthy();
  });

  it('offers the moment and the season only for the Mass category', async () => {
    await renderApp(<LibraryScreen />);
    await openMassMoment('Ofertório');
    await screen.findByLabelText(/^Pão e Vinho,/);

    await fireEvent.press(toggle('library-filter-season', 'Advento'));
    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    await fireEvent.press(toggle('library-filter-theme', 'Adoração'));

    expect(await screen.findByLabelText(/^Presença,/)).toBeTruthy();
    expect(screen.queryByTestId('library-filter-moment')).toBeNull();
    expect(screen.queryByTestId('library-filter-season')).toBeNull();
  });

  it('offers only the Mass moments that have songs, as in the discovery', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Missa' }));
    await screen.findByTestId('library-filter-moment');

    const moments = section('library-filter-moment');
    expect(await moments.findByRole('togglebutton', { name: 'Ofertório' })).toBeTruthy();
    expect(moments.queryByRole('togglebutton', { name: 'Salmo' })).toBeNull();
    expect(moments.getByRole('togglebutton', { name: 'Cordeiro de Deus' })).toBeTruthy();
  });

  it('offers the genres that have songs in Resenha/Fraternidade, as the moments in Mass (BR83)', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Resenha/Fraternidade' }));
    await screen.findByTestId('library-filter-genre');

    expect(labels(toggles('library-filter-genre'))).toEqual(['MPB']);
    await fireEvent.press(toggle('library-filter-genre', 'MPB'));

    await waitFor(() => expect(checked('library-filter-genre')).toEqual(['MPB']));
    expect(await screen.findByLabelText(/^Roda de Violão de Exemplo,.*MPB/)).toBeTruthy();

    await fireEvent.press(toggle('library-filter-theme', 'Missa'));
    await waitFor(() => expect(screen.queryByTestId('library-filter-genre')).toBeNull());
  });

  it('keeps the Resenha/Fraternidade songs out of every other category (BR29)', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Resenha/Fraternidade' }));
    expect(await screen.findByLabelText(/^Roda de Violão de Exemplo,/)).toBeTruthy();

    for (const other of CATEGORIES.filter((name) => name !== 'Resenha/Fraternidade')) {
      await fireEvent.press(toggle('library-filter-theme', other));
      await waitFor(() => expect(checked('library-filter-theme')).toEqual([other]));
      await waitFor(() =>
        expect(screen.queryByLabelText(/^Roda de Violão de Exemplo,/)).toBeNull(),
      );
    }
  });

  it('shows the search as a filter that can be removed', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'pao');
    await screen.findByLabelText(/^Pão e Vinho,/);

    await fireEvent.press(screen.getByRole('button', { name: 'Remover filtro Busca: pao' }));

    expect(await screen.findByTestId('library-categories')).toBeTruthy();
    expect(screen.getByLabelText(SEARCH).props.value).toBe('');
  });

  it('clears every filter and goes back to the discovery', async () => {
    await renderApp(<LibraryScreen />);
    await openMassMoment('Ofertório');
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'pao');
    await screen.findByText('Busca: pao');

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(await screen.findByTestId('library-categories')).toBeTruthy();
    expect(screen.getByLabelText(SEARCH).props.value).toBe('');
  });

  it('lists the artists that match the search and opens the page of one', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-categories');

    expect(screen.queryByText('Artistas')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'CORO');

    await fireEvent.press(await screen.findByLabelText(/^Coro Exemplo \(fictício\), 4 músicas/));
    expect(router.push).toHaveBeenCalledWith('/artists/artist-choir-example');
  });

  it('separates songs and artists, both at first, under their own titles', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'exemplo');

    expect(await screen.findByRole('button', { name: 'Tudo', selected: true })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Músicas, 20' })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Artistas, 2' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Artistas' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Músicas' })).toBeTruthy();
  });

  it('shows only the artists, without the categories, which are of the songs', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'exemplo');

    await fireEvent.press(await screen.findByRole('button', { name: 'Artistas, 2' }));

    expect(await screen.findByText('2 artistas')).toBeTruthy();
    expect(screen.getByLabelText(/^Grupo Exemplo \(fictício\),/)).toBeTruthy();
    expect(screen.queryByTestId('library-songs')).toBeNull();
    expect(screen.queryByTestId('library-filter-theme')).toBeNull();
  });

  it('shows only the songs', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'exemplo');

    await fireEvent.press(await screen.findByRole('button', { name: 'Músicas, 20' }));

    expect(await screen.findByTestId('library-songs')).toBeTruthy();
    expect(screen.queryByLabelText(/^Coro Exemplo \(fictício\),/)).toBeNull();
  });

  it('explains when nothing is found', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'zzzz');

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Limpar filtros' })).toBeTruthy();
  });

  it('offers to try again when the search fails', async () => {
    const { mock } = await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-selection-mass');
    mock.controls.set({ failNext: 'server' });

    await fireEvent.changeText(screen.getByLabelText(SEARCH), 'luz');

    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });
});

describe('LibraryScreen: Android back button', () => {
  type Listener = Parameters<typeof BackHandler.addEventListener>[1];
  let listeners: Listener[] = [];
  /** O botão voltar do Android: o último a se inscrever responde primeiro. */
  const pressBack = () =>
    [...listeners].reverse().some((listener) => listener({} as Parameters<Listener>[0]) === true);

  beforeEach(() => {
    listeners = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, listener) => {
      listeners.push(listener);
      return { remove: () => (listeners = listeners.filter((each) => each !== listener)) };
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('goes from the results back to the discovery', async () => {
    await renderApp(<LibraryScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Ver todas as 20 músicas' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Próxima página' }));
    await screen.findByText('Página 2 de 2');

    let handled = false;
    await act(async () => {
      handled = pressBack();
    });

    expect(handled).toBe(true);
    expect(await screen.findByTestId('library-categories')).toBeTruthy();
  });

  it('leaves the button to the app while on the discovery', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByTestId('library-categories');

    expect(pressBack()).toBe(false);
  });
});
