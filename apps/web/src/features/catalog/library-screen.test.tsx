import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { LibraryScreen } from './library-screen';

const list = () => screen.findByRole('list', { name: 'Músicas' });

describe('LibraryScreen', () => {
  it('lists published songs, paginated, linking to each one', async () => {
    await renderApp(<LibraryScreen />);

    const songs = await list();
    expect(within(songs).getAllByRole('listitem')).toHaveLength(10);
    expect(screen.getByText(/Página 1 de 2/)).toBeTruthy();
    expect(
      within(songs)
        .getByRole('link', { name: /Caminho de Vigília/ })
        .getAttribute('href'),
    ).toBe('/songs/song-vigil-path');
    expect(screen.queryByText('Canção em Moderação')).toBeNull();
  });

  it('searches ignoring accents', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    await user.type(screen.getByLabelText('Buscar por título ou artista'), 'comunhao');

    // A lista anterior continua na tela até o resultado chegar, e já contém a procurada.
    await waitFor(() =>
      expect(
        within(screen.getByRole('list', { name: 'Músicas' })).getAllByRole('listitem'),
      ).toHaveLength(1),
    );
    expect(screen.getByRole('link', { name: /Comunhão Serena/ })).toBeTruthy();
  });

  it('offers the moment and the season only for the Mass category', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    expect(screen.queryByLabelText('Momento')).toBeNull();
    expect(screen.queryByLabelText('Tempo litúrgico')).toBeNull();

    await user.selectOptions(screen.getByLabelText('Categoria'), 'mass');
    expect(screen.getByLabelText('Momento')).toBeTruthy();
    expect(screen.getByLabelText('Tempo litúrgico')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Categoria'), 'adoration');
    expect(screen.queryByLabelText('Momento')).toBeNull();
    expect(screen.queryByLabelText('Tempo litúrgico')).toBeNull();
  });

  it('filters the Mass songs by moment and by season', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();
    await user.selectOptions(screen.getByLabelText('Categoria'), 'mass');

    await user.selectOptions(screen.getByLabelText('Momento'), 'offertory');
    expect(await screen.findByRole('link', { name: /Pão e Vinho/ })).toBeTruthy();
    expect(within(await list()).getAllByRole('listitem')).toHaveLength(2);

    await user.selectOptions(screen.getByLabelText('Tempo litúrgico'), 'advent');
    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
  });

  it('filters by category, which the songs of a retreat are marked with', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    const category = screen.getByLabelText('Categoria');
    expect(
      within(category)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([
      'Todas',
      'Missa',
      'Animação',
      'Adoração',
      'Momentos',
      'Espírito Santo',
      'Nossa Senhora',
      'Resenha/Fraternidade',
    ]);
    await user.selectOptions(category, 'our_lady');

    expect(await screen.findByRole('link', { name: /Estrela de Exemplo/ })).toBeTruthy();
    expect(within(await list()).getAllByRole('listitem')).toHaveLength(1);
    await user.selectOptions(category, 'adoration');
    expect(await screen.findByRole('link', { name: /Presença/ })).toBeTruthy();
    await user.selectOptions(category, '');
    expect(await screen.findByText(/Página 1 de 2/)).toBeTruthy();
  });

  it('keeps the Resenha/Fraternidade songs out of every other category (BR29)', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();
    const category = screen.getByLabelText('Categoria');

    await user.selectOptions(category, 'fellowship');
    expect(await screen.findByRole('link', { name: /Roda de Violão de Exemplo/ })).toBeTruthy();

    for (const other of ['mass', 'animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']) {
      await user.selectOptions(category, other);
      await screen.findAllByRole('link');
      expect(screen.queryByRole('link', { name: /Roda de Violão de Exemplo/ }), other).toBeNull();
    }
  });

  it('clears the moment and the season when the category leaves Mass', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();
    await user.selectOptions(screen.getByLabelText('Categoria'), 'mass');
    await user.selectOptions(screen.getByLabelText('Momento'), 'offertory');
    expect(within(await list()).getAllByRole('listitem')).toHaveLength(2);

    await user.selectOptions(screen.getByLabelText('Categoria'), 'adoration');
    expect(await screen.findByRole('link', { name: /Presença/ })).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Categoria'), 'mass');

    expect((screen.getByLabelText('Momento') as HTMLSelectElement).value).toBe('');
    expect(await screen.findByText(/Página 1 de 2/)).toBeTruthy();
  });

  it('names the categories of each song in the list', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    await user.selectOptions(screen.getByLabelText('Categoria'), 'holy_spirit');

    const item = (await screen.findByRole('link', { name: /Caminho de Vigília/ })).closest('li');
    expect(item?.textContent).toContain('Espírito Santo');
  });

  it('shows no artists until something is searched', async () => {
    await renderApp(<LibraryScreen />);
    await list();

    expect(screen.queryByRole('list', { name: 'Artistas' })).toBeNull();
  });

  it('lists the artists that match the search, each linking to its page', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    await user.type(screen.getByLabelText('Buscar por título ou artista'), 'CORO');

    const artists = await screen.findByRole('list', { name: 'Artistas' });
    const link = within(artists).getByRole('link', { name: /Coro Exemplo \(fictício\)/ });
    expect(link.getAttribute('href')).toBe('/artists/artist-choir-example');
    expect(within(artists).getByText('3 músicas')).toBeTruthy();
  });

  it('shows no artists when none matches the search', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    await user.type(screen.getByLabelText('Buscar por título ou artista'), 'comunhao');

    await screen.findByRole('link', { name: /Comunhão Serena/ });
    expect(screen.queryByRole('list', { name: 'Artistas' })).toBeNull();
  });

  it('moves between pages', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    expect(await screen.findByText(/Página 2 de 2/)).toBeTruthy();
  });

  it('shows the empty catalog state', async () => {
    await renderApp(<LibraryScreen />, {
      setup: async (m) => m.controls.set({ emptyCatalog: true }),
    });

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
  });

  it('offers to contribute a chord sheet', async () => {
    await renderApp(<LibraryScreen />);

    expect(
      (await screen.findByRole('link', { name: 'Contribuir com cifra' })).getAttribute('href'),
    ).toBe('/songs/new');
  });
});
