import type {
  MinistryEvent,
  Playlist,
  RosterFunction,
  SetlistRevision,
  SongNote,
  SongLinks,
  MelodyRange,
} from '@missa/domain';

/** O que este módulo precisa dos repertórios: a última revisão publicada e o evento dela. */
export interface PublishedSetlists {
  published(
    userId: string,
    eventId: string,
  ): Promise<{ readonly event: MinistryEvent; readonly revision: SetlistRevision | null }>;
}

/** O que este módulo precisa da escala: o que a própria pessoa faz neste evento (BR70). */
export interface OwnFunctions {
  functionsInSeries(userId: string, seriesId: string): Promise<readonly RosterFunction[]>;
}

/** O que este módulo precisa das anotações: as particulares da própria pessoa (BR71). */
export interface OwnSongNotes {
  listOf(userId: string): Promise<readonly SongNote[]>;
}

/** O que este módulo precisa das playlists: a da conta, que não é a de outra (BR33). */
export interface OwnPlaylists {
  /** `not-found` se não existe ou é de outra conta. */
  get(userId: string, playlistId: string): Promise<Playlist>;
}

export interface DeliverableContent {
  readonly songTitle: string;
  readonly links: SongLinks;
  readonly originalKey: string;
  readonly melody?: MelodyRange | null;
  readonly chordPro: string;
}

/** O que este módulo precisa do catálogo: o conteúdo que ainda pode ser entregue (BR12). */
export interface CatalogContents {
  contents(versionIds: readonly string[]): Promise<Map<string, DeliverableContent>>;
}

/** SHA-256 em hexadecimal do texto em UTF-8; o app confere o mesmo valor antes de instalar. */
export interface ContentDigest {
  sha256Hex(content: string): string;
}

/** O que este módulo precisa dos repertórios compartilhados: o que um link abre (ADR-041). */
export interface SharedSetlists {
  /** `not-found` (`share-not-found`) se o link não abre. */
  open(code: string): Promise<{
    readonly code: string;
    readonly source: { readonly name: string; readonly personal: boolean };
    readonly event: MinistryEvent;
    readonly revision: SetlistRevision;
  }>;
}
