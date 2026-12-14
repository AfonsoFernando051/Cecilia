import type { CatalogSong, SongTags } from '../catalog/types';
import { normalizeSongTags, SONG_THEMES } from '../catalog/themes';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '../liturgy/types';
import { fail, ok, type Result } from '../shared/result';

/** O que se marca numa música. Celebrações ficam de fora: não há fonte aprovada (DEM-005). */
export type SongTagging = Pick<SongTags, 'moments' | 'seasons' | 'themes'>;

const same = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value));

/** Correção pela moderação (BR21), na ordem da liturgia e do catálogo de categorias. `null` quando não há o que gravar. */
export function changeSongTags(
  song: CatalogSong,
  input: SongTagging,
): Result<SongTags | null, 'song-removed'> {
  if (song.status === 'removed') return fail('song-removed');
  const { moments, seasons, themes } = normalizeSongTags({
    moments: LITURGICAL_MOMENTS.filter((moment) => input.moments.includes(moment)),
    seasons: LITURGICAL_SEASONS.filter((season) => input.seasons.includes(season)),
    themes: SONG_THEMES.filter((theme) => input.themes.includes(theme)),
  });
  if (
    same(moments, song.tags.moments) &&
    same(seasons, song.tags.seasons) &&
    same(themes, song.tags.themes)
  ) {
    return ok(null);
  }
  return ok({ moments, seasons, themes, celebrations: song.tags.celebrations });
}
