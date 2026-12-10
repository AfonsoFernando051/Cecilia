import { permissionsOf, type SongLinks } from '@missa/domain';
import type { SetlistVersionReference, VersionPermissions } from '@missa/domain';
import { utcDateOf } from '../../kernel/application/clock';
import type { Clock } from '../../kernel/application/clock';
import type { VersionReferenceRepository } from './ports';

export interface VersionContent {
  readonly attribution: string | null;
  readonly songTitle: string;
  readonly links: SongLinks;
  readonly originalKey: string;
  readonly chordPro: string;
  readonly permissions: VersionPermissions;
  /** Último dia da autorização (AAAA-MM-DD); `null` sem prazo ou sem registro. */
  readonly grantExpiresOn: string | null;
}

/** O que outros módulos precisam saber das versões que referenciam. */
export class CatalogReferences {
  constructor(
    private readonly references: VersionReferenceRepository,
    private readonly clock: Clock,
  ) {}

  async versions(versionIds: readonly string[]): Promise<Map<string, SetlistVersionReference>> {
    const today = utcDateOf(this.clock.now());
    const found = await this.references.references(versionIds);
    return new Map(
      found.map(({ versionId, songId, publishable, originalKey, grant }) => [
        versionId,
        { songId, publishable, originalKey, permissions: permissionsOf(grant, today) },
      ]),
    );
  }

  /** Conteúdo que ainda pode ser entregue: o de músicas retiradas fica de fora (BR12). */
  async contents(versionIds: readonly string[]): Promise<Map<string, VersionContent>> {
    const today = utcDateOf(this.clock.now());
    const found = await this.references.publishedContents(versionIds);
    return new Map(
      found.map(({ versionId, songTitle, originalKey, chordPro, links, attribution, grant }) => [
        versionId,
        {
          songTitle,
          attribution,
          originalKey,
          chordPro,
          links,
          permissions: permissionsOf(grant, today),
          grantExpiresOn: grant ? grant.expiresOn : null,
        },
      ]),
    );
  }
}
