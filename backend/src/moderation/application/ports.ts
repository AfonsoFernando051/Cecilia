import type { RecordedRights } from '@missa/api-client';
import type {
  AuditAction,
  CatalogEntry,
  CatalogSong,
  RightsGrant,
  SongLinks,
  SongReport,
  SongTags,
  SongVersion,
} from '@missa/domain';

/**
 * O que este módulo precisa do catálogo, sem acessar as tabelas dele. Chamado dentro da
 * transação da moderação, grava decisão, catálogo e auditoria juntos.
 */
export interface CatalogForReview {
  pendingVersions(): Promise<SongVersion[]>;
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

export interface RightsRecord {
  readonly versionId: string;
  readonly recordedBy: string;
  readonly rights: RightsGrant;
}

export interface RightsRecords {
  /** Grava a autorização completa; o banco recusa um registro novo que não esteja completo. */
  insert(record: RightsRecord): Promise<void>;
  /** O registro de uma versão. Os campos novos são `null` nos registros anteriores ao modelo. */
  find(versionId: string): Promise<RecordedRights | null>;
}
