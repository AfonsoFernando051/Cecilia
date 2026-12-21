import type { MelodyRange, SongLinks } from '@missa/domain';
import type { SetlistVersionReference } from '@missa/domain';
import type { VersionReferenceRepository } from './ports';

export interface VersionContent {
  readonly songTitle: string;
  readonly links: SongLinks;
  readonly originalKey: string;
  readonly melody: MelodyRange | null;
  readonly chordPro: string;
}

/** A versão publicada mais recente de uma música publicada. */
export interface CurrentVersion {
  readonly songId: string;
  readonly versionId: string;
  readonly title: string;
  readonly artist: string;
  readonly originalKey: string;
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

  /** Por música, a versão publicada vigente; músicas retiradas ou desconhecidas ficam de fora. */
  async currentVersions(songIds: readonly string[]): Promise<Map<string, CurrentVersion>> {
    const found = await this.references.currentVersions(songIds);
    return new Map(found.map((version) => [version.songId, version]));
  }

  /** Conteúdo que ainda pode ser entregue: o de músicas retiradas fica de fora (BR12). */
  async contents(versionIds: readonly string[]): Promise<Map<string, VersionContent>> {
    const found = await this.references.publishedContents(versionIds);
    return new Map(
      found.map(({ versionId, songTitle, originalKey, melody, chordPro, links }) => [
        versionId,
        { songTitle, originalKey, melody, chordPro, links },
      ]),
    );
  }
}
