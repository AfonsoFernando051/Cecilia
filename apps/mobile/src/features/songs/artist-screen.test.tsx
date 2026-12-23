import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen } from '@testing-library/react-native';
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
    expect(screen.getByText('3 músicas')).toBeTruthy();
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
