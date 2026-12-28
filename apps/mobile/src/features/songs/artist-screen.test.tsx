import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { ArtistScreen } from './artist-screen';

const { artists } = MOCK_IDS;
const CHOIR = 'Coro Exemplo (fictício)';

describe('ArtistScreen', () => {
  it('names the artist, counts the songs and opens one', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />);

    expect(await screen.findByText(CHOIR)).toBeTruthy();
    // A lista chega depois do cabeçalho: só com ela na tela a ausência abaixo prova algo.
    const gloria = await screen.findByLabelText(/^Glória de Exemplo/);
    expect(screen.getByText('4 músicas')).toBeTruthy();
    expect(screen.queryByLabelText(/^Luz da Manhã,/)).toBeNull();

    await fireEvent.press(gloria);

    expect(router.push).toHaveBeenCalledWith('/songs/song-gloria');
  });

  it('says so when no published song has that artist', async () => {
    await renderApp(<ArtistScreen artistId="ninguem" />);

    expect(await screen.findByText('Artista não encontrado')).toBeTruthy();
  });

  it('pages the songs of an artist with many', async () => {
    await renderApp(<ArtistScreen artistId={artists.group} />);
    await screen.findByText('Grupo Exemplo (fictício)');

    await fireEvent.press(await screen.findByLabelText('Próxima página'));

    expect(await screen.findByText('Página 2 de 2')).toBeTruthy();
  });
});

describe('ArtistScreen: filters', () => {
  const SEARCH = 'Buscar nas músicas deste artista';
  const toggle = (group: string, name: string) =>
    within(screen.getByTestId(group)).getByRole('togglebutton', { name });

  it('finds a song of the artist by its title, and clears the search', async () => {
    await renderApp(<ArtistScreen artistId={artists.group} />);

    await fireEvent.changeText(await screen.findByLabelText(SEARCH), 'pao');

    expect(await screen.findByLabelText(/^Pão e Vinho/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText(/^Luz da Manhã/)).toBeNull());
    expect(screen.getByText('1 música')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(await screen.findByLabelText('Próxima página')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Limpar filtros' })).toBeNull();
  });

  it('filters by category and, in the Mass, by moment', async () => {
    await renderApp(<ArtistScreen artistId={artists.group} />);
    await screen.findByLabelText(SEARCH);
    expect(screen.queryByTestId('library-filter-moment')).toBeNull();

    await fireEvent.press(toggle('library-filter-theme', 'Missa'));
    await screen.findByTestId('library-filter-moment');
    await fireEvent.press(toggle('library-filter-moment', 'Ofertório'));

    expect(await screen.findByLabelText(/^Oferta Simples/)).toBeTruthy();
    await waitFor(() => expect(screen.queryByLabelText(/^Luz da Manhã/)).toBeNull());
  });

  it('goes back to the first page when a filter changes', async () => {
    await renderApp(<ArtistScreen artistId={artists.group} />);
    await fireEvent.press(await screen.findByLabelText('Próxima página'));
    await screen.findByText('Página 2 de 2');

    await fireEvent.press(toggle('library-filter-theme', 'Adoração'));

    expect(await screen.findByLabelText(/^Presença/)).toBeTruthy();
  });

  it('says so when no song of the artist matches', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />);
    await screen.findByLabelText(SEARCH);

    await fireEvent.press(toggle('library-filter-theme', 'Espírito Santo'));

    expect(await screen.findByText('Nenhuma música encontrada')).toBeTruthy();
  });

  it('offers no filter for an artist with a single song', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />, {
      setup: async ({ client }) => {
        const artist = client.songs.artist.bind(client.songs);
        client.songs.artist = async (id) => ({ ...(await artist(id)), songCount: 1 });
      },
    });
    await screen.findByLabelText(/^Glória de Exemplo/);

    expect(screen.queryByLabelText(SEARCH)).toBeNull();
    expect(screen.queryByTestId('library-filter-theme')).toBeNull();
  });
});
