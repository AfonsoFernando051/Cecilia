import type { CatalogEntry, CatalogSong, SongReport, SongVersion } from '@missa/domain';
import { Injectable } from '@nestjs/common';
import type { Queryable } from '../database/database';
import { closeReports, openReports } from './report-store';
import {
  findSong,
  findSongIdOfVersion,
  findSongs,
  listPendingVersions,
  listVersions,
  lockSong,
  updateSongStatus,
  updateVersionStatus,
} from './song-store';

/**
 * O que a moderação precisa do catálogo, sem acessar as tabelas dele. Recebe a transação
 * de quem chama para que decisão, catálogo e auditoria sejam gravados juntos.
 */
@Injectable()
export class CatalogReview {
  pendingVersions(db: Queryable): Promise<SongVersion[]> {
    return listPendingVersions(db);
  }

  songs(db: Queryable, songIds: readonly string[]): Promise<Map<string, CatalogSong>> {
    return findSongs(db, songIds);
  }

  openReports(db: Queryable, songId?: string): Promise<SongReport[]> {
    return openReports(db, songId);
  }

  closeReports(tx: Queryable, songId: string, status: 'dismissed' | 'upheld'): Promise<void> {
    return closeReports(tx, songId, status);
  }

  songIdOfVersion(db: Queryable, versionId: string): Promise<string | null> {
    return findSongIdOfVersion(db, versionId);
  }

  async entry(db: Queryable, songId: string): Promise<CatalogEntry | null> {
    const song = await findSong(db, songId);
    return song && { song, versions: await listVersions(db, songId) };
  }

  /** Trava a música: decisões simultâneas entram em fila. */
  async lockEntry(tx: Queryable, songId: string): Promise<CatalogEntry | null> {
    const song = await lockSong(tx, songId);
    return song && { song, versions: await listVersions(tx, songId) };
  }

  /** Grava a situação decidida da música e da versão analisada. */
  async saveReview(tx: Queryable, { song, versions }: CatalogEntry, versionId: string) {
    const version = versions.find((candidate) => candidate.id === versionId);
    if (!version) throw new Error('Reviewed version is not part of the entry');
    await updateVersionStatus(tx, version);
    await updateSongStatus(tx, song);
  }

  saveSongStatus(tx: Queryable, song: CatalogSong): Promise<void> {
    return updateSongStatus(tx, song);
  }
}
