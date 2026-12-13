import type { SongLinks } from '@missa/domain';
import type { SetlistVersionReference } from '@missa/domain';
import type { VersionReferenceRepository } from './ports';

export interface VersionContent {
  readonly songTitle: string;
  readonly links: SongLinks;
  readonly originalKey: string;
  readonly chordPro: string;
}

/** O que outros módulos precisam saber das versões que referenciam. */
export class CatalogReferences {
  constructor(private readonly references: VersionReferenceRepository) {}

  async versions(versionIds: readonly string[]): Promise<Map<string, SetlistVersionReference>> {
    const found = await this.references.references(versionIds);
    return new Map(
      found.map(({ versionId, songId, publishable }) => [versionId, { songId, publishable }]),
    );
  }

  /** Conteúdo que ainda pode ser entregue: o de músicas retiradas fica de fora (BR12). */
  async contents(versionIds: readonly string[]): Promise<Map<string, VersionContent>> {
    const found = await this.references.publishedContents(versionIds);
    return new Map(
      found.map(({ versionId, songTitle, originalKey, chordPro, links }) => [
        versionId,
        { songTitle, originalKey, chordPro, links },
      ]),
    );
  }
}
