import { randomUUID } from 'node:crypto';
import type { Page, SongDetail } from '@missa/api-client';
import {
  canProposeVersion,
  canViewSong,
  canViewVersion,
  fileReport,
  isSongAuthor,
  splitVersions,
} from '@missa/domain';
import type {
  CatalogSong,
  LiturgicalMoment,
  LiturgicalSeason,
  SongVersion,
  Viewer,
} from '@missa/domain';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { insertReport, openReports } from './report-store';
import {
  findSong,
  insertSong,
  insertVersion,
  listVersions,
  lockSong,
  searchPublished,
} from './song-store';

const MAX_PAGE_SIZE = 100;

export interface SearchInput {
  readonly query: string;
  readonly moment?: LiturgicalMoment | undefined;
  readonly season?: LiturgicalSeason | undefined;
  readonly page: number;
  readonly pageSize: number;
}

export interface SheetInput {
  readonly chordPro: string;
  readonly originalKey: string;
}

export interface SubmissionInput extends SheetInput {
  readonly title: string;
  readonly artist: string;
  readonly moments: readonly LiturgicalMoment[];
}

/** Quem enviou aparece só para a própria pessoa e para moderadores. */
function visibleTo(song: CatalogSong, viewer: Viewer): CatalogSong {
  if (viewer.isModerator || isSongAuthor(song, viewer)) return song;
  const { id, title, artist, status, tags } = song;
  return { id, title, artist, status, tags };
}

/** Conteúdo invisível responde como inexistente, sem revelar que existe (BR04). */
function requireVisible(song: CatalogSong | null, viewer: Viewer): CatalogSong {
  if (!song || !canViewSong(song, viewer)) throw new NotFoundException();
  return song;
}

@Injectable()
export class Songs {
  constructor(@Inject(Database) private readonly database: Database) {}

  async search(viewer: Viewer, input: SearchInput): Promise<Page<CatalogSong>> {
    const page = Math.max(1, input.page);
    const pageSize = Math.min(Math.max(1, input.pageSize), MAX_PAGE_SIZE);
    const found = await searchPublished(this.database, {
      query: input.query,
      moment: input.moment,
      season: input.season,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    });
    return {
      items: found.items.map((song) => visibleTo(song, viewer)),
      total: found.total,
      page,
      pageSize,
    };
  }

  async detail(viewer: Viewer, songId: string): Promise<SongDetail> {
    const { song, versions } = await this.visibleEntry(this.database, viewer, songId);
    const { current, proposed, rejected } = splitVersions(song, versions, viewer);
    const latest = current.at(-1);
    if (!latest) throw new NotFoundException();
    const reports = await openReports(this.database, songId);
    return {
      song: visibleTo(song, viewer),
      versions: current,
      latest,
      proposed,
      rejected,
      canPropose: canProposeVersion(song, versions, viewer),
      reportedByMe: reports.some((report) => report.reporterId === viewer.userId),
    };
  }

  async version(viewer: Viewer, songId: string, versionId: string): Promise<SongVersion> {
    const { song, versions } = await this.visibleEntry(this.database, viewer, songId);
    const version = versions.find((candidate) => candidate.id === versionId);
    // Conteúdo retirado não é entregue nem a quem modera (BR12).
    if (!version || song.status === 'removed' || !canViewVersion(song, version, viewer)) {
      throw new NotFoundException();
    }
    return version;
  }

  /** Música nova e sua primeira versão, juntas e em moderação (RF08). */
  submit(viewer: Viewer, input: SubmissionInput): Promise<CatalogSong> {
    return this.database.transaction(async (tx) => {
      const song = await insertSong(tx, { ...input, submittedBy: viewer.userId });
      await insertVersion(tx, {
        songId: song.id,
        revision: 1,
        chordPro: input.chordPro,
        originalKey: input.originalKey,
        createdBy: viewer.userId,
      });
      return song;
    });
  }

  propose(viewer: Viewer, songId: string, sheet: SheetInput): Promise<SongVersion> {
    return this.database.transaction(async (tx) => {
      const song = requireVisible(await lockSong(tx, songId), viewer);
      if (!isSongAuthor(song, viewer)) throw new ForbiddenException();
      const versions = await listVersions(tx, songId);
      if (!canProposeVersion(song, versions, viewer)) {
        throw new ConflictException('version-not-allowed');
      }
      return insertVersion(tx, {
        songId,
        revision: (versions.at(-1)?.revision ?? 0) + 1,
        chordPro: sheet.chordPro,
        originalKey: sheet.originalKey,
        createdBy: viewer.userId,
      });
    });
  }

  report(viewer: Viewer, songId: string, reason: string): Promise<void> {
    return this.database.transaction(async (tx) => {
      const song = requireVisible(await lockSong(tx, songId), viewer);
      const result = fileReport({
        id: randomUUID(),
        song,
        reports: await openReports(tx, songId),
        reporterId: viewer.userId,
        reason,
        createdAt: new Date().toISOString(),
      });
      if (!result.ok) {
        throw result.error === 'missing-reason'
          ? new BadRequestException(result.error)
          : new ConflictException(result.error);
      }
      await insertReport(tx, result.value);
    });
  }

  private async visibleEntry(db: Queryable, viewer: Viewer, songId: string) {
    const song = requireVisible(await findSong(db, songId), viewer);
    return { song, versions: await listVersions(db, songId) };
  }
}
