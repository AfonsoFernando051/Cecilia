import type { SongSuggestion } from '@missa/api-client';
import { computeLiturgicalDay, isWithinComputedCalendar, suggestSongs } from '@missa/domain';
import type { LiturgicalMoment } from '@missa/domain';
import type { PublishedSongs } from './ports';
import { CALENDAR_REGION } from './region';

const SUGGESTION_LIMIT = 5;

export class Suggestions {
  constructor(private readonly catalog: PublishedSongs) {}

  /** Sugestões explicáveis pelo momento e pelo tempo litúrgico da data (RF13, BR09). */
  async forMoment(moment: LiturgicalMoment, date: string): Promise<SongSuggestion[]> {
    const songs = await this.catalog.songsForMoment(moment);
    const byId = new Map(songs.map((song) => [song.id, song]));
    const day = isWithinComputedCalendar(date) ? computeLiturgicalDay(date, CALENDAR_REGION) : null;
    return suggestSongs({ moment, day, songs, limit: SUGGESTION_LIMIT }).flatMap(
      ({ songId, reasons }) => {
        const song = byId.get(songId);
        return song ? [{ song, reasons }] : [];
      },
    );
  }
}
