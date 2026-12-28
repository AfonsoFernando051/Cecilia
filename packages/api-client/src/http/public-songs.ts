import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '@missa/domain';
import type { Page, PublicSong, PublicSongLists, PublicSongsApi } from '../ports';
import { createSender, requester, type HttpOptions } from './http';
import { integer, listOf, oneOf, record, text } from './responses';

function parseSong(value: unknown): PublicSong {
  const song = record(value);
  return {
    title: text(song.title),
    artist: text(song.artist),
    originalKey: text(song.originalKey),
  };
}

function parsePage(value: unknown): Page<PublicSong> {
  const page = record(value);
  return {
    items: listOf(parseSong)(page.items),
    page: integer(page.page),
    pageSize: integer(page.pageSize),
    total: integer(page.total),
  };
}

function parseLists(value: unknown): PublicSongLists {
  const lists = record(value);
  return {
    moments: listOf((moment) => oneOf(LITURGICAL_MOMENTS, moment))(lists.moments),
    seasons: listOf((season) => oneOf(LITURGICAL_SEASONS, season))(lists.seasons),
  };
}

/** As listas abertas da web (ADR-053). Nunca leva credencial: a rota é igual para todos. */
export function createHttpPublicSongsApi(options: HttpOptions): PublicSongsApi {
  const ask = requester(createSender(options, 'omit'));
  return {
    lists: () => ask('/public-songs/lists', parseLists),
    songs: (filter, page) =>
      ask(
        `/public-songs?${new URLSearchParams({ ...filter, page: String(page) }).toString()}`,
        parsePage,
      ),
  };
}
