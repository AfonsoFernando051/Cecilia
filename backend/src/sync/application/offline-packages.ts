import type { OfflineManifestDto, OfflinePurpose } from '@missa/api-client';
import { offlineValidUntil } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import type { CatalogContents, ContentDigest, PublishedSetlists } from './ports';

export interface OfflinePackage {
  readonly manifest: OfflineManifestDto;
  /** ChordPro por ID de versão; o hash de cada item permite conferir a integridade. */
  readonly payloads: Readonly<Record<string, string>>;
}

export interface OfflinePackagesDependencies {
  readonly setlists: PublishedSetlists;
  readonly catalog: CatalogContents;
  readonly digest: ContentDigest;
  readonly clock: Clock;
}

export class OfflinePackages {
  constructor(private readonly deps: OfflinePackagesDependencies) {}

  /**
   * A revisão publicada, nunca o rascunho (RF20, ADR-004). Para ler, vale a exibição; para
   * baixar, só as versões cuja autorização concede a cópia offline.
   */
  async of(
    userId: string,
    eventId: string,
    purpose: OfflinePurpose = 'read',
  ): Promise<OfflinePackage> {
    const { setlists, catalog, digest, clock } = this.deps;
    const { event, revision } = await setlists.published(userId, eventId);
    if (!revision) throw new ApplicationError('not-found', 'not-published');
    const contents = await catalog.contents(revision.items.map((item) => item.songVersionId));
    const payloads: Record<string, string> = {};
    // Só o prazo das músicas que podem ficar no aparelho limita a validade da cópia.
    const grantExpiries: (string | null)[] = [];
    const items = revision.items.flatMap((item) => {
      const content = contents.get(item.songVersionId);
      if (!content) return [];
      // Guardar no aparelho exige a cópia offline concedida e em vigor (ADR-014).
      if (purpose === 'download' && !content.permissions.offline) return [];
      payloads[item.songVersionId] = content.chordPro;
      if (content.permissions.offline) grantExpiries.push(content.grantExpiresOn);
      return [
        {
          itemKey: item.itemKey,
          songVersionId: item.songVersionId,
          hash: digest.sha256Hex(content.chordPro),
          songTitle: content.songTitle,
          originalKey: content.originalKey,
          eventKey: item.eventKey,
          moment: item.moment,
          momentName: item.momentName,
          referenceUrl: item.referenceUrl,
        },
      ];
    });
    return {
      manifest: {
        eventId,
        eventTitle: event.title,
        revision: revision.number,
        validUntil: offlineValidUntil(clock.now(), grantExpiries).toISOString(),
        items,
      },
      payloads,
    };
  }
}
