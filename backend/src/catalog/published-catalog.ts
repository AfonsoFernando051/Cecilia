import type { CatalogSong, LiturgicalMoment } from '@missa/domain';
import { Injectable } from '@nestjs/common';
import type { Queryable } from '../database/database';
import { listPublishedForMoment } from './song-store';

/** O acervo público, sem dados de quem enviou. */
@Injectable()
export class PublishedCatalog {
  async songsForMoment(db: Queryable, moment: LiturgicalMoment): Promise<CatalogSong[]> {
    const songs = await listPublishedForMoment(db, moment);
    return songs.map(({ id, title, artist, status, tags }) => ({
      id,
      title,
      artist,
      status,
      tags,
    }));
  }
}
