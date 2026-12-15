import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { LibraryScreen } from './library-screen';

const SEARCH = 'Buscar por título ou artista';
const list = (name = 'Músicas') => screen.findByRole('list', { name });
const rows = async (name?: string) => within(await list(name)).getAllByRole('listitem');
const address = () => `${window.location.pathname}${window.location.search}`;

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
    // O catálogo fictício não tem música para o Cordeiro.
    expect(moments.queryByRole('link', { name: 'Cordeiro' })).toBeNull();
  });

  it('shows a short selection of real categories, each leading to the whole list', async () => {
    await renderAt();

    expect((await rows('Músicas de Missa')).length).toBeLessThanOrEqual(5);
    expect(screen.getByRole('link', { name: 'Ver todas de Missa' }).getAttribute('href')).toBe(
      '/songs?theme=mass',
    );
    expect(await rows('Músicas de Adoração')).toHaveLength(2);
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

    const active = within(await list('Filtros ativos'));
    expect(active.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Busca: pao',
      'Missa',
      'Ofertório',
    ]);
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(await list('Explore por categoria')).toBeTruthy();
    expect(address()).toBe('/songs');
    expect((screen.getByRole('searchbox', { name: SEARCH }) as HTMLInputElement).value).toBe('');
  });

  it('removes one filter at a time', async () => {
    const user = userEvent.setup();
    await renderAt('theme=mass&moment=offertory');

    await user.click(await screen.findByRole('button', { name: 'Remover filtro Ofertório' }));

    await waitFor(() => expect(address()).toBe('/songs?theme=mass'));
  });

  it('offers the moment and the season only for the Mass category', async () => {
    const user = userEvent.setup();
    await renderAt('theme=mass');

    await user.selectOptions(screen.getByLabelText('Momento'), 'offertory');
    await user.selectOptions(screen.getByLabelText('Tempo litúrgico'), 'advent');
    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Categoria'), 'adoration');
    expect(screen.queryByLabelText('Momento')).toBeNull();
    expect(screen.queryByLabelText('Tempo litúrgico')).toBeNull();
    expect(address()).toBe('/songs?theme=adoration');
  });

  it('keeps the Resenha/Fraternidade songs out of every other category (BR29)', async () => {
    const user = userEvent.setup();
    await renderAt('theme=fellowship');
    expect(await screen.findByRole('link', { name: /Roda de Violão de Exemplo/ })).toBeTruthy();

    for (const other of ['mass', 'animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']) {
      await user.selectOptions(screen.getByLabelText('Categoria'), other);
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
    expect(within(artists).getByText('3 músicas')).toBeTruthy();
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
