import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { LibraryScreen } from './library-screen';

describe('LibraryScreen', () => {
  it('lists published songs with pagination and opens one', async () => {
    await renderApp(<LibraryScreen />);

    await fireEvent.press(await screen.findByLabelText(/^Caminho de Vigília,/));
    expect(router.push).toHaveBeenCalledWith('/songs/song-vigil-path');
    expect(screen.getByText('Página 1 de 2')).toBeTruthy();
    expect(screen.queryByLabelText(/^Canção em Moderação,/)).toBeNull();
  });

  it('searches ignoring accents', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);

    await fireEvent.changeText(screen.getByLabelText('Buscar por título ou artista'), 'comunhao');

    // A lista anterior continua na tela até o resultado chegar, e já contém a procurada.
    await waitFor(() => expect(screen.queryByLabelText(/^Caminho de Vigília,/)).toBeNull());
    expect(screen.getByLabelText(/^Comunhão Serena,/)).toBeTruthy();
  });

  it('shows no artists until something is searched', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);

    expect(screen.queryByText('Artistas')).toBeNull();
  });

  it('lists the artists that match the search and opens the page of one', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);

    await fireEvent.changeText(screen.getByLabelText('Buscar por título ou artista'), 'CORO');

    await fireEvent.press(await screen.findByLabelText(/^Coro Exemplo \(fictício\), 3 músicas/));
    expect(router.push).toHaveBeenCalledWith('/artists/artist-choir-example');
  });

  it('offers the moment and the season only for the Mass category', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);

    expect(screen.queryByLabelText('Momento: Todos')).toBeNull();
    expect(screen.queryByLabelText('Tempo litúrgico: Todos')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Categoria: Todas'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Missa' }));
    expect(await screen.findByLabelText('Momento: Todos')).toBeTruthy();
    expect(screen.getByLabelText('Tempo litúrgico: Todos')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Categoria: Missa'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Adoração' }));
    await waitFor(() => expect(screen.queryByLabelText('Momento: Todos')).toBeNull());
    expect(screen.queryByLabelText('Tempo litúrgico: Todos')).toBeNull();
  });

  it('filters the Mass songs by moment and shows the empty state', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);
    await fireEvent.press(screen.getByLabelText('Categoria: Todas'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Missa' }));

    await fireEvent.press(await screen.findByLabelText('Momento: Todos'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ofertório' }));
    expect(await screen.findByLabelText(/^Pão e Vinho,/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tempo litúrgico: Todos'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Advento' }));

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
  });

  it('clears the moment and the season when the category leaves Mass', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);
    await fireEvent.press(screen.getByLabelText('Categoria: Todas'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Missa' }));
    await fireEvent.press(await screen.findByLabelText('Momento: Todos'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ofertório' }));
    expect(await screen.findByLabelText(/^Pão e Vinho,/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Categoria: Missa'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Adoração' }));
    expect(await screen.findByLabelText(/^Presença,/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Categoria: Adoração'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Missa' }));

    expect(await screen.findByLabelText('Momento: Todos')).toBeTruthy();
    expect(await screen.findByText('Página 1 de 2')).toBeTruthy();
  });

  it('filters by category, which the songs of a retreat are marked with', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);

    await fireEvent.press(screen.getByLabelText('Categoria: Todas'));
    for (const name of [
      'Missa',
      'Animação',
      'Adoração',
      'Momentos',
      'Espírito Santo',
      'Nossa Senhora',
      'Resenha/Fraternidade',
    ]) {
      expect(screen.getByRole('radio', { name })).toBeTruthy();
    }
    await fireEvent.press(screen.getByRole('radio', { name: 'Nossa Senhora' }));

    expect(await screen.findByLabelText(/^Estrela de Exemplo,/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText(/^Caminho de Vigília,/)).toBeNull());
  });

  it('shows the Resenha/Fraternidade songs only under their own category (BR29)', async () => {
    await renderApp(<LibraryScreen />);
    await screen.findByLabelText(/^Caminho de Vigília,/);

    await fireEvent.press(screen.getByLabelText('Categoria: Todas'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Resenha/Fraternidade' }));
    expect(await screen.findByLabelText(/^Roda de Violão de Exemplo,/)).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Categoria: Resenha/Fraternidade'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Missa' }));
    await screen.findByLabelText(/^Caminho de Vigília,/);
    expect(screen.queryByLabelText(/^Roda de Violão de Exemplo,/)).toBeNull();
  });

  it('names the categories of each song in the list', async () => {
    await renderApp(<LibraryScreen />);

    expect(await screen.findByLabelText(/^Caminho de Vigília,.*Espírito Santo/)).toBeTruthy();
  });

  it('offers to contribute', async () => {
    await renderApp(<LibraryScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Contribuir com cifra' }));

    expect(router.push).toHaveBeenCalledWith('/songs/new');
  });
});
