import type { SongTags } from '@missa/domain';
import type { Messages } from '@missa/i18n';

/** Para a moderação conferir antes de aprovar (BR09). Sem tempo marcado, vale para todos. */
export function describeSongTags({ moments, seasons }: SongTags, t: Messages) {
  return {
    moments: t.moderation.indicatedMoments(
      moments.map((moment) => t.moments[moment]).join(', ') || t.moderation.noMoment,
    ),
    seasons: t.moderation.indicatedSeasons(
      seasons.map((season) => t.seasons[season]).join(', ') || t.moderation.anySeason,
    ),
  };
}
