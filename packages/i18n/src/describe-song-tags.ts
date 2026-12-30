import type { SongTagging } from '@missa/domain';
import type { Messages } from './messages';

/** Para a moderação conferir e para o registro dela. Sem tempo marcado, vale para todos; sem categoria, nenhuma. */
export function describeSongTags({ moments, seasons, themes, genres }: SongTagging, t: Messages) {
  return {
    moments: t.moderation.indicatedMoments(
      moments.map((moment) => t.moments[moment]).join(', ') || t.moderation.noMoment,
    ),
    seasons: t.moderation.indicatedSeasons(
      seasons.map((season) => t.seasons[season]).join(', ') || t.moderation.anySeason,
    ),
    themes: t.moderation.indicatedThemes(
      themes.map((theme) => t.themes[theme]).join(', ') || t.moderation.noTheme,
    ),
    // Só a Resenha/Fraternidade tem gênero (BR83); nas outras, a linha não aparece.
    genres:
      genres && themes.includes('fellowship')
        ? t.moderation.indicatedGenres(
            genres.map((genre) => t.genres[genre]).join(', ') || t.moderation.noGenre,
          )
        : null,
  };
}

/** Uma linha só, para o registro da moderação. */
export const songTagsNote = (tags: SongTagging, t: Messages) =>
  Object.values(describeSongTags(tags, t))
    .filter((line) => line !== null)
    .join(' · ');
