import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, within } from '@testing-library/react';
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
    expect(screen.getByText('3 músicas')).toBeTruthy();
    const songs = screen.getByRole('list', { name: 'Músicas do artista' });
    expect(within(songs).getAllByRole('listitem')).toHaveLength(3);
    expect(
      within(songs)
        .getByRole('link', { name: /Glória de Exemplo/ })
        .getAttribute('href'),
    ).toBe('/songs/song-gloria');
  });

  it('shows only the songs of that artist', async () => {
    await renderApp(<ArtistScreen artistId={artists.choir} />);
    await screen.findByRole('heading', { level: 1, name: CHOIR });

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
    const songs = screen.getByRole('list', { name: 'Músicas do artista' });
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

    await user.click(screen.getByRole('button', { name: 'Próxima página' }));

    expect(await screen.findByText(/Página 2 de 2/)).toBeTruthy();
  });
});
