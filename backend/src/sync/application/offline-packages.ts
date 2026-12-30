import type { OfflineManifestDto } from '@missa/api-client';
import { offlineValidUntil, seriesIdOf } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError } from '../../kernel/application/errors';
import { personalNoteOf } from './personal-note';
import type {
  CatalogContents,
  ContentDigest,
  OwnFunctions,
  OwnSongNotes,
  PublishedSetlists,
} from './ports';

export interface OfflinePackage {
  readonly manifest: OfflineManifestDto;
  /** ChordPro por ID de versão; o hash de cada item permite conferir a integridade. */
  readonly payloads: Readonly<Record<string, string>>;
}

export interface OfflinePackagesDependencies {
  readonly setlists: PublishedSetlists;
  readonly catalog: CatalogContents;
  readonly rosters: OwnFunctions;
  readonly songNotes: OwnSongNotes;
  readonly digest: ContentDigest;
  readonly clock: Clock;
}

export class OfflinePackages {
  constructor(private readonly deps: OfflinePackagesDependencies) {}

  /**
   * A revisão publicada, nunca o rascunho (RF20, ADR-004). Todas as músicas da biblioteca
   * podem ser lidas e guardadas no aparelho.
   */
  async of(userId: string, eventId: string): Promise<OfflinePackage> {
    const { setlists, catalog, rosters, songNotes, digest, clock } = this.deps;
    const { event, revision } = await setlists.published(userId, eventId);
    if (!revision) throw new ApplicationError('not-found', 'not-published');
    const contents = await catalog.contents(revision.items.map((item) => item.songVersionId));
    const ownFunctions = await rosters.functionsInSeries(userId, seriesIdOf(event));
    const ownNote = personalNoteOf(await songNotes.listOf(userId));
    const payloads: Record<string, string> = {};
    const items = revision.items.flatMap((item) => {
      const content = contents.get(item.songVersionId);
      if (!content) return [];
      payloads[item.songVersionId] = content.chordPro;
      return [
        {
          itemKey: item.itemKey,
          songId: item.songId,
          songVersionId: item.songVersionId,
          hash: digest.sha256Hex(content.chordPro),
          songTitle: content.songTitle,
          originalKey: content.originalKey,
          ...(content.melody ? { melody: content.melody } : {}),
          eventKey: item.eventKey,
          ...(item.capo ? { capo: item.capo } : {}),
          moment: item.moment,
          momentName: item.momentName,
          links: content.links,
          ...(item.notes?.length ? { notes: item.notes } : {}),
          ...ownNote(item.songId),
        },
      ];
    });
    return {
      manifest: {
        eventId,
        eventTitle: event.title,
        revision: revision.number,
        validUntil: offlineValidUntil(clock.now()).toISOString(),
        ...(ownFunctions.length > 0 ? { ownFunctions } : {}),
        items,
      },
      payloads,
    };
  }
}
