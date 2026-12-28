import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { ArtistScreen } from './artist-screen';

const { artists } = MOCK_IDS;
const CHOIR = 'Coro Exemplo (fictício)';

describe('ArtistScreen', () => {
  it('names the artist, counts the songs and links to each one', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />);

    expect(await screen.findByRole('heading', { level: 1, name: CHOIR })).toBeTruthy();
    expect(screen.getByText('4 músicas')).toBeTruthy();
    const songs = await screen.findByRole('list', { name: 'Músicas do artista' });
    expect(within(songs).getAllByRole('listitem')).toHaveLength(4);
    expect(
      within(songs)
        .getByRole('link', { name: /Glória de Exemplo/ })
        .getAttribute('href'),
    ).toBe('/songs/song-gloria');
  });

  it('shows only the songs of that artist', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />);
    await screen.findByRole('list', { name: 'Músicas do artista' });

    expect(screen.queryByText('Luz da Manhã')).toBeNull();
  });

  it('goes back to the library', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />);

    expect(
      (await screen.findByRole('link', { name: 'Voltar para a biblioteca' })).getAttribute('href'),
    ).toBe('/songs');
  });

  it('goes back to the library it was opened from, and keeps it for its songs', async () => {
    const back = encodeURIComponent('/songs?q=coro');
    setLocation(`/artists/${artists.choir}`, `back=${back}`);
    await renderApp(<ArtistScreen artistId={artists.choir} />);

    expect(
      (await screen.findByRole('link', { name: 'Voltar para a biblioteca' })).getAttribute('href'),
    ).toBe('/songs?q=coro');
    const songs = await screen.findByRole('list', { name: 'Músicas do artista' });
    expect(
      within(songs)
        .getByRole('link', { name: /Glória de Exemplo/ })
        .getAttribute('href'),
    ).toBe(`/songs/song-gloria?back=${back}`);
  });

  it('says so when no published song has that artist', async () => {
    await renderApp(<ArtistScreen artistId="ninguem" />);

    expect(await screen.findByText('Artista não encontrado')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Músicas do artista' })).toBeNull();
  });

  it('pages the songs of an artist with many', async () => {
    const user = userEvent.setup();
    await renderApp(<ArtistScreen artistId={artists.group} />);
    await screen.findByRole('heading', { level: 1, name: 'Grupo Exemplo (fictício)' });

    await user.click(await screen.findByRole('button', { name: 'Próxima página' }));

    expect(await screen.findByText(/Página 2 de 2/)).toBeTruthy();
  });
});

describe('ArtistScreen: filters', () => {
  const SEARCH = 'Buscar nas músicas deste artista';
  const path = `/artists/${artists.group}`;
  const address = () => `${window.location.pathname}${window.location.search}`;
  const titles = async () =>
    within(await screen.findByRole('list', { name: 'Músicas do artista' }))
      .getAllByRole('link')
      .map((link) => link.querySelector('span')?.textContent);
  const filter = (group: string, name: string) =>
    within(screen.getByRole('group', { name: group })).getByRole('button', { name });

  function renderAt(query = '', artistId: string = artists.group) {
    const at = `/artists/${artistId}`;
    window.history.replaceState(null, '', query ? `${at}?${query}` : at);
    setLocation(at, query);
    return renderApp(<ArtistScreen artistId={artistId} />);
  }

  it('finds a song of the artist by its title and writes the search in the address', async () => {
    const user = userEvent.setup();
    await renderAt();

    await user.type(await screen.findByRole('searchbox', { name: SEARCH }), 'pao');

    await waitFor(async () => expect(await titles()).toEqual(['Pão e Vinho']));
    expect(screen.getByText('1 música')).toBeTruthy();
    expect(address()).toBe(`${path}?q=pao`);
  });

  it('filters by category and, in the Mass, by moment and season', async () => {
    const user = userEvent.setup();
    await renderAt();
    await screen.findByRole('searchbox', { name: SEARCH });
    expect(screen.queryByRole('group', { name: 'Momento' })).toBeNull();

    await user.click(filter('Categoria', 'Missa'));
    await user.click(
      within(await screen.findByRole('group', { name: 'Momento' })).getByRole('button', {
        name: 'Ofertório',
      }),
    );

    await waitFor(async () => expect(await titles()).toEqual(['Oferta Simples', 'Pão e Vinho']));
    expect(screen.getByRole('group', { name: 'Tempo litúrgico' })).toBeTruthy();
    expect(address()).toBe(`${path}?theme=mass&moment=offertory`);
  });

  it('keeps the point of the library it was opened from', async () => {
    const user = userEvent.setup();
    const back = encodeURIComponent('/songs?q=grupo');
    await renderAt(`back=${back}`);
    await screen.findByRole('searchbox', { name: SEARCH });

    await user.click(filter('Categoria', 'Adoração'));

    expect(address()).toBe(`${path}?theme=adoration&back=${back}`);
    expect(
      screen.getByRole('link', { name: 'Voltar para a biblioteca' }).getAttribute('href'),
    ).toBe('/songs?q=grupo');
  });

  it('opens with the filters of the address, at the first page when they change', async () => {
    const user = userEvent.setup();
    await renderAt('page=2');
    expect(await screen.findByText('Página 2 de 2')).toBeTruthy();

    await user.click(filter('Categoria', 'Missa'));

    expect(address()).toBe(`${path}?theme=mass`);
  });

  it('goes to the last page when the address asks for one past it', async () => {
    await renderAt('page=9');

    expect(await screen.findByText('Página 2 de 2')).toBeTruthy();
  });

  it('says so when nothing matches, and clears the filters', async () => {
    const user = userEvent.setup();
    await renderAt('q=inexistente');

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(await titles()).toHaveLength(10);
    expect(address()).toBe(path);
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull();
  });

  it('offers no filter for an artist with a single song', async () => {
    window.history.replaceState(null, '', path);
    setLocation(path);
    await renderApp(<ArtistScreen artistId={artists.choir} />, {
      setup: async ({ client }) => {
        const artist = client.songs.artist.bind(client.songs);
        client.songs.artist = async (id) => ({ ...(await artist(id)), songCount: 1 });
      },
    });
    await screen.findByRole('list', { name: 'Músicas do artista' });

    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Categoria' })).toBeNull();
  });
});
