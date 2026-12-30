import { TYPING_PAUSE_MS } from '@missa/app-core';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { LibraryScreen } from './library-screen';

const SEARCH = 'Buscar por título ou artista';
const list = (name = 'Músicas') => screen.findByRole('list', { name });
const rows = async (name?: string) => within(await list(name)).getAllByRole('listitem');
const address = () => `${window.location.pathname}${window.location.search}`;
/** O botão marcado de um grupo de filtros. */
const pressed = (group: string, name: string) =>
  within(screen.getByRole('group', { name: group })).getByRole('button', { name, pressed: true });

/** Abre a Biblioteca no endereço pedido. */
function renderAt(query = '', options?: Parameters<typeof renderApp>[1]) {
  window.history.replaceState(null, '', query ? `/songs?${query}` : '/songs');
  setLocation('/songs', query);
  return renderApp(<LibraryScreen />, options);
}

describe('LibraryScreen: discovery', () => {
  it('opens with the search, the categories and no list of the whole catalog', async () => {
    await renderAt();

    expect(screen.getByRole('searchbox', { name: SEARCH })).toBeTruthy();
    const categories = within(screen.getByRole('list', { name: 'Explore por categoria' }));
    expect(categories.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/songs?theme=mass',
      '/songs?theme=animation',
      '/songs?theme=adoration',
      '/songs?theme=moments',
      '/songs?theme=holy_spirit',
      '/songs?theme=our_lady',
      '/songs?theme=fellowship',
    ]);
    expect(screen.queryByRole('list', { name: 'Músicas' })).toBeNull();
  });

  it('offers to contribute a chord sheet', async () => {
    await renderAt();

    expect(screen.getByRole('link', { name: 'Contribuir com cifra' }).getAttribute('href')).toBe(
      '/songs/new',
    );
  });

  it('shortcuts only the Mass moments that have songs', async () => {
    await renderAt();

    const moments = within(await list('Momentos da missa'));
    expect(moments.getByRole('link', { name: 'Ofertório' }).getAttribute('href')).toBe(
      '/songs?theme=mass&moment=offertory',
    );
    // O catálogo fictício não tem música para o Salmo.
    expect(moments.queryByRole('link', { name: 'Salmo' })).toBeNull();
  });

  it('shortcuts the liturgical seasons of the Mass, the same ones its results offer', async () => {
    await renderAt();

    const seasons = within(await list('Tempos litúrgicos')).getAllByRole('link');
    expect(seasons.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Advento', '/songs?theme=mass&season=advent'],
      ['Natal', '/songs?theme=mass&season=christmas'],
      ['Tempo Comum', '/songs?theme=mass&season=ordinary'],
      ['Quaresma', '/songs?theme=mass&season=lent'],
      ['Tríduo Pascal', '/songs?theme=mass&season=triduum'],
      ['Tempo Pascal', '/songs?theme=mass&season=easter'],
    ]);
  });

  it('leaves the liturgical seasons out when the catalog has no Mass song', async () => {
    await renderAt('', {
      setup: async (mock) => {
        const { songs } = mock.client;
        const search = songs.search.bind(songs);
        songs.search = async (input) =>
          input.theme === 'mass'
            ? { ...(await search(input)), items: [], total: 0 }
            : search(input);
      },
    });

    expect(await rows('Músicas de Adoração')).toHaveLength(5);
    expect(screen.queryByRole('list', { name: 'Tempos litúrgicos' })).toBeNull();
  });

  it('shows a short selection of real categories, each leading to the whole list', async () => {
    await renderAt();

    expect((await rows('Músicas de Missa')).length).toBeLessThanOrEqual(5);
    expect(screen.getByRole('link', { name: 'Ver todas de Missa' }).getAttribute('href')).toBe(
      '/songs?theme=mass',
    );
    expect(await rows('Músicas de Adoração')).toHaveLength(5);
    expect(screen.getByRole('link', { name: 'Ver todas de Adoração' }).getAttribute('href')).toBe(
      '/songs?theme=adoration',
    );
  });

  it('opens the songs of a selection with no search to go back to', async () => {
    await renderAt();

    const [link] = within(await list('Músicas de Missa')).getAllByRole('link');
    expect(link?.getAttribute('href')).toMatch(/^\/songs\/[^?]+$/);
  });

  it('leads to the paginated list of the whole catalog', async () => {
    await renderAt();

    const all = await screen.findByRole('link', { name: /^Ver todas as \d+ músicas$/ });
    expect(all.getAttribute('href')).toBe('/songs?view=all');
  });

  it('says the catalog is empty instead of showing empty sections', async () => {
    await renderAt('', { setup: async (m) => m.controls.set({ emptyCatalog: true }) });

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Momentos da missa' })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Tempos litúrgicos' })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Músicas de Missa' })).toBeNull();
  });
});

describe('LibraryScreen: results', () => {
  it('gives the results the screen while searching, ignoring accents', async () => {
    const user = userEvent.setup();
    await renderAt();

    await user.type(screen.getByRole('searchbox', { name: SEARCH }), 'comunhao');

    await screen.findByRole('link', { name: /Comunhão Serena/ });
    expect(await rows()).toHaveLength(1);
    expect(screen.queryByRole('list', { name: 'Explore por categoria' })).toBeNull();
    expect(address()).toBe('/songs?q=comunhao');
  });

  it('opens each result keeping the way back to the same results', async () => {
    await renderAt('q=vigilia&page=1');

    const [link] = within(await list()).getAllByRole('link');
    expect(link?.getAttribute('href')).toMatch(
      new RegExp(`^/songs/[^?]+\\?back=${encodeURIComponent('/songs?q=vigilia')}$`),
    );
  });

  it('drops a search still being typed when a link is touched, not to cancel its navigation (DEM-115)', async () => {
    const user = userEvent.setup();
    await renderAt('q=vigilia');
    const [song] = within(await list()).getAllByRole('link');
    song?.addEventListener('click', (event) => event.preventDefault());
    const written = vi.spyOn(window.history, 'replaceState');
    const field = screen.getByRole<HTMLInputElement>('searchbox', { name: SEARCH });

    await user.type(field, ' p');
    await user.click(song as HTMLElement);

    // O campo volta à busca que está na tela, a mesma a que o "Voltar" da música leva.
    expect(field.value).toBe('vigilia');
    await new Promise((resolve) => setTimeout(resolve, 2 * TYPING_PAUSE_MS));
    expect(written).not.toHaveBeenCalled();
    written.mockRestore();
  });

  it('keeps the search when the link opens in another tab', async () => {
    const user = userEvent.setup();
    await renderAt('q=vigilia');
    const [song] = within(await list()).getAllByRole('link');
    song?.addEventListener('click', (event) => event.preventDefault());

    await user.type(screen.getByRole('searchbox', { name: SEARCH }), ' p');
    await user.keyboard('{Control>}');
    await user.click(song as HTMLElement);
    await user.keyboard('{/Control}');

    await waitFor(() => expect(address()).toBe('/songs?q=vigilia+p'));
  });

  it('keeps waiting for the pause when what was touched is not a link', async () => {
    const user = userEvent.setup();
    await renderAt('q=vigilia');
    await list();

    await user.type(screen.getByRole('searchbox', { name: SEARCH }), ' p');
    await user.click(screen.getByRole('heading', { level: 1 }));

    expect(address()).toBe('/songs?q=vigilia');
    await waitFor(() => expect(address()).toBe('/songs?q=vigilia+p'));
  });

  it('shows the original key of each result', async () => {
    await renderAt('q=vigilia');

    const [row] = await rows();
    expect(row?.textContent).toMatch(/Tom [A-G]/);
  });

  it('restores the search, the filters and the page from the address', async () => {
    await renderAt('view=all&page=2');

    expect(await screen.findByText(/Página 2 de 2/)).toBeTruthy();
  });

  it('moves between pages, keeping the page in the address', async () => {
    const user = userEvent.setup();
    await renderAt('view=all');
    expect(await rows()).toHaveLength(10);

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    expect(await screen.findByText(/Página 2 de 2/)).toBeTruthy();
    expect(address()).toBe('/songs?page=2&view=all');
  });

  it('falls back to the last page when the address asks for one past it', async () => {
    await renderAt('view=all&page=9');

    expect(await screen.findByText(/Página 2 de 2/)).toBeTruthy();
  });

  it('shows the active filters and clears them all', async () => {
    const user = userEvent.setup();
    await renderAt('q=pao&theme=mass&moment=offertory');

    // A categoria e o momento aparecem marcados nos próprios botões; a busca, à parte.
    const active = within(await list('Filtros ativos'));
    expect(active.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Busca: pao']);
    expect(pressed('Categoria', 'Missa')).toBeTruthy();
    expect(pressed('Momento', 'Ofertório')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(await list('Explore por categoria')).toBeTruthy();
    expect(address()).toBe('/songs');
    expect((screen.getByRole('searchbox', { name: SEARCH }) as HTMLInputElement).value).toBe('');
  });

  it('keeps the categories as the buttons of the discovery, with no list of options', async () => {
    const user = userEvent.setup();
    await renderAt('theme=animation');
    await list();

    expect(screen.queryByRole('combobox')).toBeNull();
    const categories = within(screen.getByRole('group', { name: 'Categoria' }));
    expect(categories.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Missa',
      'Animação',
      'Adoração',
      'Momentos',
      'Espírito Santo',
      'Nossa Senhora',
      'Resenha/Fraternidade',
    ]);
    expect(pressed('Categoria', 'Animação')).toBeTruthy();

    await user.click(categories.getByRole('button', { name: 'Adoração' }));

    await waitFor(() => expect(address()).toBe('/songs?theme=adoration'));
    expect(pressed('Categoria', 'Adoração')).toBeTruthy();
  });

  it('removes one filter at a time, by choosing it again', async () => {
    const user = userEvent.setup();
    await renderAt('theme=mass&moment=offertory');
    await list();

    await user.click(pressed('Momento', 'Ofertório'));

    await waitFor(() => expect(address()).toBe('/songs?theme=mass'));
    await user.click(pressed('Categoria', 'Missa'));
    // Sem filtro nenhum, a Biblioteca volta à descoberta.
    await waitFor(() => expect(address()).toBe('/songs'));
  });

  it('offers only the Mass moments that have songs, as in the discovery', async () => {
    await renderAt('theme=mass');

    const moments = within(await screen.findByRole('group', { name: 'Momento' }));
    expect(await moments.findByRole('button', { name: 'Ofertório' })).toBeTruthy();
    // O catálogo fictício não tem música para o Salmo.
    expect(moments.queryByRole('button', { name: 'Salmo' })).toBeNull();
    expect(moments.getByRole('button', { name: 'Cordeiro de Deus' })).toBeTruthy();
  });

  it('offers the moment and the season only for the Mass category', async () => {
    const user = userEvent.setup();
    await renderAt('theme=mass');

    const moments = within(await screen.findByRole('group', { name: 'Momento' }));
    await user.click(await moments.findByRole('button', { name: 'Ofertório' }));
    await user.click(
      within(screen.getByRole('group', { name: 'Tempo litúrgico' })).getByRole('button', {
        name: 'Advento',
      }),
    );
    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();

    await user.click(
      within(screen.getByRole('group', { name: 'Categoria' })).getByRole('button', {
        name: 'Adoração',
      }),
    );
    expect(screen.queryByRole('group', { name: 'Momento' })).toBeNull();
    expect(screen.queryByRole('group', { name: 'Tempo litúrgico' })).toBeNull();
    expect(address()).toBe('/songs?theme=adoration');
  });

  it('offers the genres that have songs in Resenha/Fraternidade, as the moments in Mass (BR83)', async () => {
    const user = userEvent.setup();
    await renderAt('theme=fellowship');

    const genres = within(await screen.findByRole('group', { name: 'Gênero' }));
    expect(genres.getAllByRole('button').map((button) => button.textContent)).toEqual(['MPB']);
    expect(screen.queryByRole('group', { name: 'Momento' })).toBeNull();
    await user.click(genres.getByRole('button', { name: 'MPB' }));

    await waitFor(() => expect(address()).toBe('/songs?theme=fellowship&genre=mpb'));
    expect(pressed('Gênero', 'MPB')).toBeTruthy();
    expect(
      await screen.findByRole('link', { name: /Roda de Violão de Exemplo.*MPB/ }),
    ).toBeTruthy();

    await user.click(
      within(screen.getByRole('group', { name: 'Categoria' })).getByRole('button', {
        name: 'Missa',
      }),
    );
    await waitFor(() => expect(address()).toBe('/songs?theme=mass'));
    expect(screen.queryByRole('group', { name: 'Gênero' })).toBeNull();
  });

  it('shows a genre the address asks for even without songs, to be undone', async () => {
    await renderAt('theme=fellowship&genre=reggae');

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    expect(pressed('Gênero', 'Reggae')).toBeTruthy();
  });

  it('keeps the Resenha/Fraternidade songs out of every other category (BR29)', async () => {
    const user = userEvent.setup();
    await renderAt('theme=fellowship');
    expect(await screen.findByRole('link', { name: /Roda de Violão de Exemplo/ })).toBeTruthy();

    for (const other of [
      'Missa',
      'Animação',
      'Adoração',
      'Momentos',
      'Espírito Santo',
      'Nossa Senhora',
    ]) {
      await user.click(
        within(screen.getByRole('group', { name: 'Categoria' })).getByRole('button', {
          name: other,
        }),
      );
      await screen.findByRole('list', { name: 'Músicas' });
      await waitFor(() =>
        expect(screen.queryByRole('link', { name: /Roda de Violão de Exemplo/ })).toBeNull(),
      );
    }
  });

  it('lists the artists that match the search, each linking to its page', async () => {
    await renderAt('q=CORO');

    const artists = await list('Artistas');
    const link = within(artists).getByRole('link', { name: /Coro Exemplo \(fictício\)/ });
    expect(link.getAttribute('href')).toBe(
      `/artists/artist-choir-example?back=${encodeURIComponent('/songs?q=CORO')}`,
    );
    expect(within(artists).getByText('4 músicas')).toBeTruthy();
  });

  it('separates songs and artists, showing both first under their own titles', async () => {
    await renderAt('q=exemplo');

    const choice = await screen.findByRole('group', { name: 'Mostrar na busca' });
    expect(within(choice).getByRole('button', { name: 'Tudo', pressed: true })).toBeTruthy();
    expect(await within(choice).findByRole('button', { name: 'Músicas 20' })).toBeTruthy();
    expect(await within(choice).findByRole('button', { name: 'Artistas 2' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Artistas' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Músicas' })).toBeTruthy();
    expect(await rows('Artistas')).toHaveLength(2);
  });

  it('shows only the artists, and keeps the choice in the address', async () => {
    const user = userEvent.setup();
    await renderAt('q=exemplo');
    const choice = await screen.findByRole('group', { name: 'Mostrar na busca' });

    await user.click(await within(choice).findByRole('button', { name: 'Artistas 2' }));

    expect(address()).toBe('/songs?q=exemplo&in=artists');
    expect(await rows('Artistas')).toHaveLength(2);
    expect(screen.queryByRole('list', { name: 'Músicas' })).toBeNull();
    expect(screen.getByText('2 artistas')).toBeTruthy();
    // A categoria é das músicas: some enquanto só os artistas estão à vista.
    expect(screen.queryByRole('group', { name: 'Categoria' })).toBeNull();
  });

  it('shows only the songs', async () => {
    const user = userEvent.setup();
    await renderAt('q=exemplo');
    const choice = await screen.findByRole('group', { name: 'Mostrar na busca' });

    await user.click(await within(choice).findByRole('button', { name: 'Músicas 20' }));

    expect(address()).toBe('/songs?q=exemplo&in=songs');
    expect(await rows()).toHaveLength(10);
    expect(screen.queryByRole('list', { name: 'Artistas' })).toBeNull();
  });

  it('marks which songs are versions of another one (BR58)', async () => {
    await renderAt('q=gratidao');

    const found = await rows();
    expect(found).toHaveLength(4);
    expect(found.filter((row) => within(row).queryByText(/^Versão/))).toHaveLength(3);
    expect(screen.getByRole('link', { name: /Gratidão.*Versão simplificada/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Gratidão.*Versão riff/ })).toBeTruthy();
  });

  it('offers no choice without a search, since there are no artists to show', async () => {
    await renderAt('theme=mass');
    await list();

    expect(screen.queryByRole('group', { name: 'Mostrar na busca' })).toBeNull();
  });

  it('explains when nothing is found', async () => {
    await renderAt('q=zzzz');

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Limpar filtros' })).toBeTruthy();
  });

  it('follows the address when it changes outside the screen', async () => {
    await renderAt('q=pao');
    await list();

    act(() => window.history.pushState(null, '', '/songs'));

    expect(await list('Explore por categoria')).toBeTruthy();
    expect((screen.getByRole('searchbox', { name: SEARCH }) as HTMLInputElement).value).toBe('');
  });

  it('offers to try again when the search fails', async () => {
    await renderAt('view=all', {
      setup: async (m) => m.controls.set({ failNext: 'server' }),
    });

    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeTruthy();
  });

  it('shows no pagination when the results fit on one page', async () => {
    await renderAt('q=vigilia');
    await list();

    expect(screen.queryByRole('navigation', { name: 'Páginas' })).toBeNull();
  });
});
