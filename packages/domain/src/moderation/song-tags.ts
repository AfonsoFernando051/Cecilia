import type { CatalogSong, SongTagging, SongTags } from '../catalog/types';
import { normalizeSongTags, SONG_GENRES, SONG_THEMES } from '../catalog/themes';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '../liturgy/types';
import { fail, ok, type Result } from '../shared/result';

export type { SongTagging } from '../catalog/types';

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/**
 * As marcas pedidas, na ordem da liturgia e do catálogo de categorias e com as regras delas
 * (BR23, BR29, BR83). `null` quando são as que a música já tem.
 */
function retag(current: SongTags, input: SongTagging): Required<SongTagging> | null {
  const wantedGenres = input.genres ?? current.genres;
  const { moments, seasons, themes, genres } = normalizeSongTags({
    moments: LITURGICAL_MOMENTS.filter((moment) => input.moments.includes(moment)),
    seasons: LITURGICAL_SEASONS.filter((season) => input.seasons.includes(season)),
    themes: SONG_THEMES.filter((theme) => input.themes.includes(theme)),
    genres: SONG_GENRES.filter((genre) => wantedGenres.includes(genre)),
  });
  const unchanged =
    same(moments, current.moments) &&
    same(seasons, current.seasons) &&
    same(themes, current.themes) &&
    same(genres, current.genres);
  return unchanged ? null : { moments, seasons, themes, genres };
}

/** Correção pela moderação (BR21). `null` quando não há o que gravar. */
export function changeSongTags(
  song: CatalogSong,
  input: SongTagging,
): Result<SongTags | null, 'song-removed'> {
  if (song.status === 'removed') return fail('song-removed');
  const tagging = retag(song.tags, input);
  return ok(tagging && { ...tagging, celebrations: song.tags.celebrations });
}

/**
 * O que uma nova versão propõe para as marcas da música, que só mudam quando a moderação a
 * aprova (BR21). `null` quando a proposta não muda nada.
 */
export function proposedSongTags(song: CatalogSong, input: SongTagging): SongTagging | null {
  return retag(song.tags, input);
}
