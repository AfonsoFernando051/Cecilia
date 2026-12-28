import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SongListIndex } from './song-list-index';
import { SongListFailure, SongListMissing } from './song-list-notices';
import { SongListPage } from './song-list-page';

const songs = [
  { title: 'Alvorada', artist: 'Autor fictício', originalKey: 'G' },
  { title: 'Vigília', artist: 'Outra voz', originalKey: 'Am' },
];
const page = (total: number, number = 1) => ({ items: songs, page: number, pageSize: 100, total });
const link = (name: string) => screen.getByRole('link', { name }).getAttribute('href');

describe('a public song list (RF50)', () => {
  it('shows title, artist and key, and asks for an account to open the sheets', () => {
    render(<SongListPage filter={{ moment: 'entrance' }} songs={page(2)} />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Cantos de entrada para a missa' }),
    ).toBeTruthy();
    expect(screen.getByText('2 músicas')).toBeTruthy();
    const rows = within(
      screen.getByRole('list', { name: 'Cantos de entrada para a missa' }),
    ).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'AlvoradaAutor fictícioTom G',
      'VigíliaOutra vozTom Am',
    ]);
    expect(link('Criar conta')).toBe('/sign-up');
    expect(link('Já tenho conta')).toBe('/sign-in');
    expect(link('Todas as listas')).toBe('/musicas');
  });

  it('says who marks the songs, because it is not an official source', () => {
    render(<SongListPage filter={{ season: 'lent' }} songs={page(2)} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Cantos para a Quaresma' })).toBeTruthy();
    expect(screen.getByText(/Não é uma lista litúrgica oficial/)).toBeTruthy();
  });

  it('has no page links when everything fits in one', () => {
    render(<SongListPage filter={{ moment: 'entrance' }} songs={page(100)} />);

    expect(screen.queryByRole('navigation', { name: 'Páginas da lista' })).toBeNull();
  });

  it('leads to the next page and back', () => {
    const { rerender } = render(
      <SongListPage filter={{ moment: 'entrance' }} songs={page(201, 1)} />,
    );
    expect(screen.getByText('Página 1 de 3')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Página anterior' })).toBeNull();
    expect(link('Próxima página')).toBe('/musicas/entrada?pagina=2');

    rerender(<SongListPage filter={{ moment: 'entrance' }} songs={page(201, 3)} />);
    expect(link('Página anterior')).toBe('/musicas/entrada?pagina=2');
    expect(screen.queryByRole('link', { name: 'Próxima página' })).toBeNull();
  });

  it('says when there is nothing yet', () => {
    render(
      <SongListPage
        filter={{ moment: 'amen' }}
        songs={{ items: [], page: 1, pageSize: 100, total: 0 }}
      />,
    );

    expect(screen.getByText('Ainda não há músicas publicadas nesta lista.')).toBeTruthy();
  });
});

describe('the index of the public song lists', () => {
  it('leads only to the lists that have songs', () => {
    render(<SongListIndex lists={{ moments: ['entrance'], seasons: ['lent'] }} />);

    const moments = screen.getByRole('region', { name: 'Por momento da missa' });
    expect(within(moments).getAllByRole('link')).toHaveLength(1);
    expect(link('Entrada')).toBe('/musicas/entrada');
    expect(link('Quaresma')).toBe('/musicas/quaresma');
  });

  it('leaves out a group with no list, and says when there is none at all', () => {
    const { rerender } = render(<SongListIndex lists={{ moments: ['entrance'], seasons: [] }} />);
    expect(screen.queryByRole('region', { name: 'Por tempo litúrgico' })).toBeNull();

    rerender(<SongListIndex lists={{ moments: [], seasons: [] }} />);
    expect(screen.getByText('Ainda não há músicas publicadas nesta lista.')).toBeTruthy();
  });
});

describe('when a list does not open', () => {
  it('leads back to all the lists', () => {
    render(<SongListMissing />);

    expect(screen.getByRole('heading', { level: 1, name: 'Lista não encontrada' })).toBeTruthy();
    expect(link('Todas as listas')).toBe('/musicas');
  });

  it('offers to try again', () => {
    let tries = 0;
    render(<SongListFailure onRetry={() => (tries += 1)} />);

    screen.getByRole('button', { name: 'Tentar de novo' }).click();

    expect(tries).toBe(1);
  });
});
