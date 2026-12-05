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

  it('filters by moment and by season', async () => {
    const user = userEvent.setup();
    await renderApp(<LibraryScreen />);
    await list();

    await user.selectOptions(screen.getByLabelText('Momento'), 'offertory');
    expect(await screen.findByRole('link', { name: /Pão e Vinho/ })).toBeTruthy();
    expect(within(await list()).getAllByRole('listitem')).toHaveLength(2);

    await user.selectOptions(screen.getByLabelText('Tempo litúrgico'), 'advent');
    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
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
