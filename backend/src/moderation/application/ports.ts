import type {
  AuditAction,
  CatalogEntry,
  CatalogSong,
  SongLinks,
  SongReport,
  SongTags,
  SongVersion,
  VersionChoice,
  VersionOf,
} from '@missa/domain';

/**
 * O que este módulo precisa do catálogo, sem acessar as tabelas dele. Chamado dentro da
 * transação da moderação, grava decisão, catálogo e auditoria juntos.
 */
export interface CatalogForReview {
  pendingVersions(): Promise<SongVersion[]>;
  /**
   * Quem criou cada versão, que pode não ser quem enviou a música: a moderação também propõe
   * (BR06). As versões do acervo inicial não têm autor registrado e ficam de fora.
   */
  creatorsOf(versionIds: readonly string[]): Promise<Map<string, string>>;
  songs(songIds: readonly string[]): Promise<Map<string, CatalogSong>>;
  openReports(songId?: string): Promise<SongReport[]>;
  closeReports(songId: string, status: 'dismissed' | 'upheld'): Promise<void>;
  songIdOfVersion(versionId: string): Promise<string | null>;
  entry(songId: string): Promise<CatalogEntry | null>;
  /** Trava a música: decisões simultâneas entram em fila. */
  lockEntry(songId: string): Promise<CatalogEntry | null>;
  saveReview(entry: CatalogEntry, versionId: string): Promise<void>;
  saveSongStatus(song: CatalogSong): Promise<void>;
  saveSongLinks(songId: string, links: SongLinks): Promise<void>;
  saveSongTags(songId: string, tags: SongTags): Promise<void>;
  /** Uma associação por vez; antes de travar a música. */
  lockGroups(): Promise<void>;
  /** Associa a música a outra, ou a torna principal; devolve de qual ela ficou versão (BR58). */
  setVersionOf(songId: string, choice: VersionChoice | null): Promise<VersionOf | null>;
}

/** O que este módulo precisa das contas: os nomes de exibição. */
export interface AccountNames {
  displayNames(userIds: readonly string[]): Promise<Map<string, string>>;
}

export interface AuditRecord {
  readonly id: string;
  readonly actorId: string;
  readonly action: AuditAction;
  readonly songId: string;
  readonly versionId: string | null;
  readonly note: string;
  readonly occurredAt: Date;
}

export interface AuditLog {
  record(entry: Omit<AuditRecord, 'id' | 'occurredAt'>): Promise<void>;
  /** Decisões mais recentes primeiro. */
  recent(): Promise<AuditRecord[]>;
}
