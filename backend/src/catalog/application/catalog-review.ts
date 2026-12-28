import type {
  CatalogEntry,
  CatalogSong,
  SongLinks,
  SongReport,
  SongTags,
  SongVersion,
  VersionChoice,
  VersionOf,
} from '@missa/domain';
import type { ReportRepository, SongRepository } from './ports';
import { setVersionOf } from './song-groups';

/**
 * O que a moderação precisa do catálogo, sem acessar as tabelas dele. Chamado dentro da
 * transação da moderação, grava decisão, catálogo e auditoria juntos.
 */
export class CatalogReview {
  constructor(
    private readonly songRepository: SongRepository,
    private readonly reportRepository: ReportRepository,
  ) {}

  pendingVersions(): Promise<SongVersion[]> {
    return this.songRepository.pendingVersions();
  }

  creatorsOf(versionIds: readonly string[]): Promise<Map<string, string>> {
    return this.songRepository.creatorsOf(versionIds);
  }

  songs(songIds: readonly string[]): Promise<Map<string, CatalogSong>> {
    return this.songRepository.findMany(songIds);
  }

  openReports(songId?: string): Promise<SongReport[]> {
    return this.reportRepository.open(songId);
  }

  closeReports(songId: string, status: 'dismissed' | 'upheld'): Promise<void> {
    return this.reportRepository.close(songId, status);
  }

  songIdOfVersion(versionId: string): Promise<string | null> {
    return this.songRepository.songIdOfVersion(versionId);
  }

  async entry(songId: string): Promise<CatalogEntry | null> {
    const song = await this.songRepository.find(songId);
    return song && { song, versions: await this.songRepository.versionsOf(songId) };
  }

  /** Trava a música: decisões simultâneas entram em fila. */
  async lockEntry(songId: string): Promise<CatalogEntry | null> {
    const song = await this.songRepository.lock(songId);
    return song && { song, versions: await this.songRepository.versionsOf(songId) };
  }

  /** Grava a situação decidida da música e da versão analisada. */
  async saveReview({ song, versions }: CatalogEntry, versionId: string): Promise<void> {
    const version = versions.find((candidate) => candidate.id === versionId);
    if (!version) throw new Error('Reviewed version is not part of the entry');
    await this.songRepository.saveVersionStatus(version);
    if (version.status === 'published' && version.proposedArtists)
      await this.songRepository.saveSongArtists(song, version.proposedArtists);
    await this.songRepository.saveSongStatus(song);
  }

  saveSongStatus(song: CatalogSong): Promise<void> {
    return this.songRepository.saveSongStatus(song);
  }

  /** Uma associação por vez; antes de travar a música. */
  lockGroups(): Promise<void> {
    return this.songRepository.lockGroups();
  }

  setVersionOf(songId: string, choice: VersionChoice | null): Promise<VersionOf | null> {
    return setVersionOf(this.songRepository, songId, choice);
  }

  saveSongTags(songId: string, tags: SongTags): Promise<void> {
    return this.songRepository.saveSongTags(songId, tags);
  }

  saveSongLinks(songId: string, links: SongLinks): Promise<void> {
    return this.songRepository.saveSongLinks(songId, links);
  }
}
