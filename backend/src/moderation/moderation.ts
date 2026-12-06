import type {
  AuditEntry,
  ModerationCase,
  ModerationQueue,
  ModerationReport,
} from '@missa/api-client';
import { reviewVersion, splitVersions, takeDownSong } from '@missa/domain';
import type { CatalogEntry, CatalogSong, ReviewDecision, SongReport, User } from '@missa/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CatalogReview } from '../catalog';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { AccountDirectory } from '../identity';
import {
  findRecordedRights,
  insertAudit,
  insertRightsRecord,
  recentAudit,
} from './moderation-store';

const REMOVED_ACCOUNT = 'Conta removida';

/** A data a que a validade das autorizações se refere (AAAA-MM-DD, em UTC). */
const todayUtc = () => new Date().toISOString().slice(0, 10);

function required<Value>(value: Value | null | undefined): Value {
  if (value === null || value === undefined) throw new NotFoundException();
  return value;
}

@Injectable()
export class Moderation {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(CatalogReview) private readonly catalog: CatalogReview,
    @Inject(AccountDirectory) private readonly accounts: AccountDirectory,
  ) {}

  async queue(): Promise<ModerationQueue> {
    const db = this.database;
    const versions = await this.catalog.pendingVersions(db);
    const reports = await this.catalog.openReports(db);
    const audit = await recentAudit(db);
    const songs = await this.catalog.songs(db, [
      ...versions.map((version) => version.songId),
      ...reports.map((report) => report.songId),
      ...audit.map((record) => record.songId),
    ]);
    const nameOf = await this.namesOf([
      ...[...songs.values()].flatMap((song) => song.submittedBy ?? []),
      ...reports.map((report) => report.reporterId),
      ...audit.map((record) => record.actorId),
    ]);
    const songOf = (songId: string) => required(songs.get(songId));
    return {
      submissions: versions.map((version) => {
        const song = songOf(version.songId);
        return {
          kind: song.status === 'pending' ? 'new-song' : 'new-version',
          song,
          version,
          authorName: nameOf(song.submittedBy),
        };
      }),
      reports: reports.map((report) => describeReport(report, songOf(report.songId), nameOf)),
      history: audit.map(
        ({ id, actorId, action, songId, versionId, note, occurredAt }): AuditEntry => ({
          id,
          at: occurredAt.toISOString(),
          actorName: nameOf(actorId),
          action,
          songId,
          songTitle: songOf(songId).title,
          note,
          ...(versionId ? { versionId } : {}),
        }),
      ),
    };
  }

  async describeCase(moderator: User, songId: string): Promise<ModerationCase> {
    const { song, versions } = required(await this.catalog.entry(this.database, songId));
    const reports = await this.catalog.openReports(this.database, songId);
    const nameOf = await this.namesOf([
      ...(song.submittedBy ? [song.submittedBy] : []),
      ...reports.map((report) => report.reporterId),
    ]);
    const viewer = { userId: moderator.id, isModerator: true };
    const { current, proposed } = splitVersions(song, versions, viewer);
    const isNew = song.status === 'pending';
    const inUse = isNew ? null : (current.at(-1) ?? null);
    return {
      song,
      rights: inUse ? await findRecordedRights(this.database, inUse.id) : null,
      authorName: song.submittedBy ? nameOf(song.submittedBy) : null,
      published: inUse,
      pending: isNew ? (versions.find((v) => v.status === 'pending') ?? null) : proposed,
      reports: reports.map((report) => describeReport(report, song, nameOf)),
    };
  }

  review(moderator: User, versionId: string, decision: ReviewDecision): Promise<void> {
    return this.database.transaction(async (tx) => {
      const songId = required(await this.catalog.songIdOfVersion(tx, versionId));
      const entry = await this.locked(tx, songId);
      const result = reviewVersion(entry, versionId, decision, todayUtc());
      if (!result.ok) {
        throw result.error === 'not-pending'
          ? new ConflictException(result.error)
          : new BadRequestException(result.error);
      }
      await this.catalog.saveReview(tx, result.value, versionId);
      const approved = decision.kind === 'approve';
      if (approved) {
        await insertRightsRecord(tx, {
          versionId,
          rights: decision.rights,
          recordedBy: moderator.id,
        });
      }
      await insertAudit(tx, {
        actorId: moderator.id,
        action: approved ? 'version-approved' : 'version-rejected',
        songId,
        versionId,
        note: approved ? decision.rights.evidence : decision.reason,
      });
    });
  }

  takeDown(moderator: User, songId: string, reason: string): Promise<void> {
    return this.database.transaction(async (tx) => {
      const result = takeDownSong(await this.locked(tx, songId));
      if (!result.ok) throw new ConflictException(result.error);
      await this.catalog.saveSongStatus(tx, result.value.song);
      await this.catalog.closeReports(tx, songId, 'upheld');
      await insertAudit(tx, {
        actorId: moderator.id,
        action: 'song-taken-down',
        songId,
        versionId: null,
        note: reason,
      });
    });
  }

  dismissReports(moderator: User, songId: string, reason: string): Promise<void> {
    return this.database.transaction(async (tx) => {
      await this.locked(tx, songId);
      const open = await this.catalog.openReports(tx, songId);
      if (open.length === 0) throw new ConflictException('no-open-report');
      await this.catalog.closeReports(tx, songId, 'dismissed');
      await insertAudit(tx, {
        actorId: moderator.id,
        action: 'reports-dismissed',
        songId,
        versionId: null,
        note: reason,
      });
    });
  }

  private async locked(tx: Queryable, songId: string): Promise<CatalogEntry> {
    return required(await this.catalog.lockEntry(tx, songId));
  }

  private async namesOf(userIds: readonly string[]) {
    const names = await this.accounts.displayNames(this.database, userIds);
    return (userId: string | undefined) => (userId && names.get(userId)) || REMOVED_ACCOUNT;
  }
}

function describeReport(
  report: SongReport,
  song: CatalogSong,
  nameOf: (userId: string) => string,
): ModerationReport {
  return { report, song, reporterName: nameOf(report.reporterId) };
}
