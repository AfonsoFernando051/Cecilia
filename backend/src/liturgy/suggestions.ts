import type { SongSuggestion } from '@missa/api-client';
import { suggestSongs } from '@missa/domain';
import type { LiturgicalMoment } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { PublishedCatalog } from '../catalog';
import { Database } from '../database/database';

const SUGGESTION_LIMIT = 5;

@Injectable()
export class Suggestions {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(PublishedCatalog) private readonly catalog: PublishedCatalog,
  ) {}

  /**
   * Sugestões explicáveis por momento (RF13, BR09). Ainda não há fonte litúrgica (DEM-005),
   * então o tempo e a celebração da data não entram.
   */
  async forMoment(moment: LiturgicalMoment): Promise<SongSuggestion[]> {
    const songs = await this.catalog.songsForMoment(this.database, moment);
    const byId = new Map(songs.map((song) => [song.id, song]));
    return suggestSongs({ moment, day: null, songs, limit: SUGGESTION_LIMIT }).flatMap(
      ({ songId, reasons }) => {
        const song = byId.get(songId);
        return song ? [{ song, reasons }] : [];
      },
    );
  }
}
