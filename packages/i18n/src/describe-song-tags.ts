import type { SongTags } from '@missa/domain';
import type { Messages } from './messages';

/** Para a moderação conferir e para o registro dela. Sem tempo marcado, vale para todos. */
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

/** Uma linha só, para o registro da moderação. */
export const songTagsNote = (tags: SongTags, t: Messages) =>
  Object.values(describeSongTags(tags, t)).join(' · ');
