import { createHash } from 'node:crypto';
import type { OfflineManifestDto, OfflinePurpose } from '@missa/api-client';
import { offlineValidUntil } from '@missa/domain';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CatalogReferences } from '../catalog';
import { Database } from '../database/database';
import { Setlists } from '../setlists';

export interface OfflinePackage {
  readonly manifest: OfflineManifestDto;
  /** ChordPro por ID de versão; o hash de cada item permite conferir a integridade. */
  readonly payloads: Readonly<Record<string, string>>;
}

/** SHA-256 em hexadecimal do texto em UTF-8; o app confere o mesmo valor antes de instalar. */
const hashOf = (content: string) => createHash('sha256').update(content, 'utf8').digest('hex');

@Injectable()
export class OfflinePackages {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Setlists) private readonly setlists: Setlists,
    @Inject(CatalogReferences) private readonly catalog: CatalogReferences,
  ) {}

  /**
   * A revisão publicada, nunca o rascunho (RF20, ADR-004). Para ler, vale a exibição; para
   * baixar, só as versões cuja autorização concede a cópia offline.
   */
  async of(
    userId: string,
    eventId: string,
    purpose: OfflinePurpose = 'read',
  ): Promise<OfflinePackage> {
    const { event, revision } = await this.setlists.published(userId, eventId);
    if (!revision) throw new NotFoundException('not-published');
    const contents = await this.catalog.contents(
      this.database,
      revision.items.map((item) => item.songVersionId),
    );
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
          hash: hashOf(content.chordPro),
          songTitle: content.songTitle,
          originalKey: content.originalKey,
          eventKey: item.eventKey,
          moment: item.moment,
        },
      ];
    });
    return {
      manifest: {
        eventId,
        eventTitle: event.title,
        revision: revision.number,
        validUntil: offlineValidUntil(new Date(), grantExpiries).toISOString(),
        items,
      },
      payloads,
    };
  }
}
