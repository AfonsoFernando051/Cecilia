import { describe, expect, it } from 'vitest';
import type { CatalogSong } from '../catalog/types';
import type { LiturgicalDay } from '../liturgy/types';
import { suggestSongs } from './suggest-songs';

const song = (
  id: string,
  title: string,
  tags: Partial<CatalogSong['tags']>,
  status: CatalogSong['status'] = 'published',
): CatalogSong => ({
  id,
  title,
  artist: 'Autor fictício',
  status,
  tags: { moments: [], seasons: [], celebrations: [], ...tags },
});

const advent: LiturgicalDay = {
  date: '2026-11-29',
  region: 'BR',
  celebration: 'Domingo fictício do Advento',
  season: 'advent',
  color: 'purple',
  gloria: false,
  source: { name: 'Dados fictícios', version: 'mock-1', isMock: true },
};

const songs = [
  song('1', 'Vigília', { moments: ['entrance'], seasons: ['advent'] }),
  song('2', 'Aurora', { moments: ['entrance'] }),
  song('3', 'Estrela', { moments: ['entrance'], seasons: ['christmas'] }),
  song('4', 'Comunhão Serena', { moments: ['communion'] }),
  song('5', 'Pendente', { moments: ['entrance'], seasons: ['advent'] }, 'pending'),
  song('6', 'Caminho', {
    moments: ['entrance'],
    seasons: ['advent'],
    celebrations: ['Domingo fictício do Advento'],
  }),
  song('7', 'Bálsamo', { moments: ['entrance'] }),
];

describe('suggestSongs', () => {
  it('suggests only published songs tagged for the moment and compatible with the season', () => {
    const ids = suggestSongs({ moment: 'entrance', day: advent, songs }).map((s) => s.songId);

    expect(ids).toEqual(['6', '1', '2', '7']);
  });

  it('explains every suggestion', () => {
    const [first, second, third] = suggestSongs({ moment: 'entrance', day: advent, songs });

    expect(first?.reasons).toEqual(['moment', 'season', 'celebration']);
    expect(second?.reasons).toEqual(['moment', 'season']);
    expect(third?.reasons).toEqual(['moment']);
  });

  it('is deterministic, breaking ties by title', () => {
    const shuffled = [...songs].reverse();

    expect(suggestSongs({ moment: 'entrance', day: advent, songs: shuffled })).toEqual(
      suggestSongs({ moment: 'entrance', day: advent, songs }),
    );
  });

  it('ranks only by moment when the liturgical day is unknown', () => {
    const ids = suggestSongs({ moment: 'entrance', day: null, songs }).map((s) => s.songId);

    expect(ids).toEqual(['2', '7', '6', '3', '1']);
  });

  it('respects the limit', () => {
    expect(suggestSongs({ moment: 'entrance', day: advent, songs, limit: 2 })).toHaveLength(2);
  });

  it('returns an empty list when nothing fits', () => {
    expect(suggestSongs({ moment: 'psalm', day: advent, songs })).toEqual([]);
  });
});
