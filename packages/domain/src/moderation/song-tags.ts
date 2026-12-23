import type { CatalogSong, SongTagging, SongTags } from '../catalog/types';
import { normalizeSongTags, SONG_THEMES } from '../catalog/themes';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '../liturgy/types';
import { fail, ok, type Result } from '../shared/result';

export type { SongTagging } from '../catalog/types';

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/**
 * As marcas pedidas, na ordem da liturgia e do catálogo de categorias e com as regras delas
 * (BR23, BR29). `null` quando são as que a música já tem.
 */
function retag(current: SongTags, input: SongTagging): SongTagging | null {
  const { moments, seasons, themes } = normalizeSongTags({
    moments: LITURGICAL_MOMENTS.filter((moment) => input.moments.includes(moment)),
    seasons: LITURGICAL_SEASONS.filter((season) => input.seasons.includes(season)),
    themes: SONG_THEMES.filter((theme) => input.themes.includes(theme)),
  });
  const unchanged =
    same(moments, current.moments) &&
    same(seasons, current.seasons) &&
    same(themes, current.themes);
  return unchanged ? null : { moments, seasons, themes };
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
