import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  normalizeSearchText,
  type CatalogSong,
} from '@missa/domain';
import type { PublicSong, PublicSongFilter, PublicSongsApi } from '../ports';
import { songFixtures, versionFixtures, type SongFixture } from './fixtures/songs';

const PAGE_SIZE = 100;

const versionIds = new Set(versionFixtures.map(({ songId }) => songId));
const published = songFixtures.filter(({ song }) => song.status === 'published');

const isIn = ({ tags }: CatalogSong, filter: PublicSongFilter) =>
  'moment' in filter ? tags.moments.includes(filter.moment) : tags.seasons.includes(filter.season);

const nameOf = ({ title, artist }: PublicSong) => normalizeSearchText(`${title} ${artist}`);

function publicSongOf({ song, versions }: SongFixture): PublicSong[] {
  const current = versions.filter(({ status }) => status === 'published').at(-1);
  if (!current) return [];
  return [{ title: song.title, artist: song.artist, originalKey: current.originalKey }];
}

/** Mesmo título e artista aparecem uma vez; a principal vem antes e fica (BR58). */
function listOf(filter: PublicSongFilter): PublicSong[] {
  const byName = new Map<string, PublicSong>();
  const mainFirst = published
    .filter(({ song }) => isIn(song, filter))
    .sort((a, b) => Number(versionIds.has(a.song.id)) - Number(versionIds.has(b.song.id)));
  for (const song of mainFirst.flatMap(publicSongOf))
    if (!byName.has(nameOf(song))) byName.set(nameOf(song), song);
  return [...byName.values()].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
}

/** As listas abertas da demonstração, feitas no servidor da web com as músicas fictícias. */
export function createMockPublicSongs(): PublicSongsApi {
  return {
    lists: async () => ({
      moments: LITURGICAL_MOMENTS.filter((moment) => listOf({ moment }).length > 0),
      seasons: LITURGICAL_SEASONS.filter((season) => listOf({ season }).length > 0),
    }),
    async songs(filter, page) {
      const found = listOf(filter);
      return {
        items: found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
        page,
        pageSize: PAGE_SIZE,
        total: found.length,
      };
    },
  };
}
