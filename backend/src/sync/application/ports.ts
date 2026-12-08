import type { MinistryEvent, SetlistRevision, VersionPermissions, SongLinks } from '@missa/domain';

/** O que este módulo precisa dos repertórios: a última revisão publicada e o evento dela. */
export interface PublishedSetlists {
  published(
    userId: string,
    eventId: string,
  ): Promise<{ readonly event: MinistryEvent; readonly revision: SetlistRevision | null }>;
}

export interface DeliverableContent {
  readonly songTitle: string;
  readonly links: SongLinks;
  readonly originalKey: string;
  readonly chordPro: string;
  readonly permissions: VersionPermissions;
  /** Último dia da autorização (AAAA-MM-DD); `null` sem prazo ou sem registro. */
  readonly grantExpiresOn: string | null;
}

/** O que este módulo precisa do catálogo: o conteúdo que ainda pode ser entregue (BR12). */
export interface CatalogContents {
  contents(versionIds: readonly string[]): Promise<Map<string, DeliverableContent>>;
}

/** SHA-256 em hexadecimal do texto em UTF-8; o app confere o mesmo valor antes de instalar. */
export interface ContentDigest {
  sha256Hex(content: string): string;
}
