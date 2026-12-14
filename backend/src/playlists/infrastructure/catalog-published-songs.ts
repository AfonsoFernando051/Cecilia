import type { PlaylistSong } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { CatalogReferences } from '../../catalog';
import type { PublishedSongs } from '../application/ports';

/** Liga a porta do módulo ao catálogo, sem que um conheça o SQL do outro (ADR-018). */
@Injectable()
export class CatalogPublishedSongs implements PublishedSongs {
  constructor(@Inject(CatalogReferences) private readonly catalog: CatalogReferences) {}

  async current(songIds: readonly string[]): Promise<Map<string, PlaylistSong>> {
    const found = await this.catalog.currentVersions(songIds);
    return new Map(
      [...found].map(([songId, version]) => [
        songId,
        {
          songId,
          songVersionId: version.versionId,
          title: version.title,
          artist: version.artist,
          originalKey: version.originalKey,
        },
      ]),
    );
  }
}
