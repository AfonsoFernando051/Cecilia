import type { CatalogSong, LiturgicalMoment } from '@missa/domain';
import type { SongRepository } from './ports';

/** O acervo público, sem dados de quem enviou. */
export class PublishedCatalog {
  constructor(private readonly songs: SongRepository) {}

  async songsForMoment(moment: LiturgicalMoment): Promise<CatalogSong[]> {
    const songs = await this.songs.publishedForMoment(moment);
    return songs.map(({ id, title, artist, status, tags, links }) => ({
      id,
      title,
      artist,
      status,
      tags,
      links,
    }));
  }
}
