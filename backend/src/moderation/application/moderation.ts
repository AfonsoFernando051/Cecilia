import type {
  AuditEntry,
  ModerationCase,
  ModerationQueue,
  ModerationReport,
} from '@missa/api-client';
import {
  changeSongLinks,
  changeSongTags,
  reviewVersion,
  splitVersions,
  takeDownSong,
} from '@missa/domain';
import type {
  CatalogEntry,
  CatalogSong,
  ReviewDecision,
  SongLinks,
  SongReport,
  SongTagging,
  SongTags,
  User,
  VersionChoice,
  VersionOf,
} from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type { AccountNames, AuditLog, CatalogForReview } from './ports';

export interface ModerationDependencies {
  readonly catalog: CatalogForReview;
  readonly accounts: AccountNames;
  readonly audit: AuditLog;
  readonly transactions: Transactions;
  /** O que aparece no lugar do nome de uma conta que não existe mais. */
  readonly removedAccountName: string;
  /** O registro da aprovação de uma versão, no idioma do servidor. */
  readonly approvedNote: string;
  /** Como os momentos e tempos aparecem no registro, no idioma do servidor. */
  readonly describeTags: (tags: SongTags) => string;
  /** De qual música ficou versão, ou que é a principal, no idioma do servidor. */
  readonly describeVersionOf: (versionOf: VersionOf | null) => string;
}

export class Moderation {
  constructor(private readonly deps: ModerationDependencies) {}

  async queue(): Promise<ModerationQueue> {
    const { catalog, audit } = this.deps;
    const versions = await catalog.pendingVersions();
    const reports = await catalog.openReports();
    const history = await audit.recent();
    const songs = await catalog.songs([
      ...versions.map((version) => version.songId),
      ...reports.map((report) => report.songId),
      ...history.map((record) => record.songId),
    ]);
    const creators = await catalog.creatorsOf(versions.map((version) => version.id));
    const nameOf = await this.namesOf([
      ...[...songs.values()].flatMap((song) => song.submittedBy ?? []),
      ...creators.values(),
      ...reports.map((report) => report.reporterId),
      ...history.map((record) => record.actorId),
    ]);
    const songOf = (songId: string) => requireFound(songs.get(songId));
    return {
      submissions: versions.map((version) => {
        const song = songOf(version.songId);
        return {
          kind: song.status === 'pending' ? 'new-song' : 'new-version',
          song,
          version,
          // Quem criou a versão: a moderação também propõe versões de músicas alheias (BR06).
          authorName: nameOf(creators.get(version.id) ?? song.submittedBy),
        };
      }),
      reports: reports.map((report) => describeReport(report, songOf(report.songId), nameOf)),
      history: history.map(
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
    const { catalog } = this.deps;
    const { song, versions } = requireFound(await catalog.entry(songId));
    const reports = await catalog.openReports(songId);
    const viewer = { userId: moderator.id, isModerator: true };
    const { current, proposed } = splitVersions(song, versions, viewer);
    const isNew = song.status === 'pending';
    const inUse = isNew ? null : (current.at(-1) ?? null);
    const pending = isNew ? (versions.find((v) => v.status === 'pending') ?? null) : proposed;
    // Com uma versão em análise, quem a criou; sem ela, quem enviou a música (BR06, BR22).
    const sender = pending
      ? ((await catalog.creatorsOf([pending.id])).get(pending.id) ?? song.submittedBy)
      : song.submittedBy;
    const nameOf = await this.namesOf([
      ...(sender ? [sender] : []),
      ...reports.map((report) => report.reporterId),
    ]);
    return {
      song,
      authorName: sender ? nameOf(sender) : null,
      ownSubmission: sender === moderator.id,
      published: inUse,
      pending,
      reports: reports.map((report) => describeReport(report, song, nameOf)),
    };
  }

  review(moderator: User, versionId: string, decision: ReviewDecision): Promise<void> {
    const { catalog, audit, transactions } = this.deps;
    return transactions.run(async () => {
      const songId = requireFound(await catalog.songIdOfVersion(versionId));
      const entry = await this.locked(songId);
      const result = reviewVersion(entry, versionId, decision);
      if (!result.ok) {
        // Os demais erros da revisão são dados inválidos na decisão.
        throw new ApplicationError(
          result.error === 'not-pending' ? 'conflict' : 'invalid',
          result.error,
        );
      }
      await catalog.saveReview(result.value, versionId);
      const approved = decision.kind === 'approve';
      await audit.record({
        actorId: moderator.id,
        action: approved ? 'version-approved' : 'version-rejected',
        songId,
        versionId,
        note: approved ? this.deps.approvedNote : decision.reason,
      });
      // Os links que vieram com a versão só valem na música depois de aprovados (BR19).
      const linked = changeSongLinks(entry.song, result.value.song.links);
      if (approved && linked.ok && linked.value) {
        await catalog.saveSongLinks(songId, linked.value.links);
        await audit.record({
          actorId: moderator.id,
          action: 'links-changed',
          songId,
          versionId,
          note: linked.value.note,
        });
      }
      // Assim como as marcações (BR21).
      const tagged = changeSongTags(entry.song, result.value.song.tags);
      if (approved && tagged.ok && tagged.value) {
        await catalog.saveSongTags(songId, tagged.value);
        await audit.record({
          actorId: moderator.id,
          action: 'tags-changed',
          songId,
          versionId,
          note: this.deps.describeTags(tagged.value),
        });
      }
    });
  }

  takeDown(moderator: User, songId: string, reason: string): Promise<void> {
    const { catalog, audit, transactions } = this.deps;
    return transactions.run(async () => {
      const result = takeDownSong(await this.locked(songId));
      if (!result.ok) throw new ApplicationError('conflict', result.error);
      await catalog.saveSongStatus(result.value.song);
      await catalog.closeReports(songId, 'upheld');
      await audit.record({
        actorId: moderator.id,
        action: 'song-taken-down',
        songId,
        versionId: null,
        note: reason,
      });
    });
  }

  dismissReports(moderator: User, songId: string, reason: string): Promise<void> {
    const { catalog, audit, transactions } = this.deps;
    return transactions.run(async () => {
      await this.locked(songId);
      const open = await catalog.openReports(songId);
      if (open.length === 0) throw new ApplicationError('conflict', 'no-open-report');
      await catalog.closeReports(songId, 'dismissed');
      await audit.record({
        actorId: moderator.id,
        action: 'reports-dismissed',
        songId,
        versionId: null,
        note: reason,
      });
    });
  }

  /** Vale na hora para todos os ministérios (BR19). */
  setSongLinks(moderator: User, songId: string, links: SongLinks): Promise<void> {
    const { catalog, audit, transactions } = this.deps;
    return transactions.run(async () => {
      const { song } = await this.locked(songId);
      const result = changeSongLinks(song, links);
      if (!result.ok) {
        throw new ApplicationError(
          result.error === 'song-removed' ? 'conflict' : 'invalid',
          result.error,
        );
      }
      if (!result.value) return;
      await catalog.saveSongLinks(songId, result.value.links);
      await audit.record({
        actorId: moderator.id,
        action: 'links-changed',
        songId,
        versionId: null,
        note: result.value.note,
      });
    });
  }

  /**
   * Preenchimento pedido pela administração (ADR-032): grava o link só se o campo ainda estiver
   * vazio, com a pessoa que pediu na auditoria. `false`: já havia link, ou a música foi retirada.
   */
  fillMissingSongLinks(
    actorId: string,
    songId: string,
    provider: 'youtube' | 'spotify',
    url: string,
  ): Promise<boolean> {
    const { catalog, audit, transactions } = this.deps;
    return transactions.run(async () => {
      const { song } = await this.locked(songId);
      if (song.status === 'removed' || song.links[provider]) return false;
      const result = changeSongLinks(song, { ...song.links, [provider]: url });
      if (!result.ok) throw new ApplicationError('invalid', result.error);
      if (!result.value) return false;
      await catalog.saveSongLinks(songId, result.value.links);
      await audit.record({
        actorId,
        action: 'links-changed',
        songId,
        versionId: null,
        note: result.value.note,
      });
      return true;
    });
  }

  /** Alimenta busca e sugestões na hora (BR09, BR21). */
  setSongTags(moderator: User, songId: string, tagging: SongTagging): Promise<void> {
    const { catalog, audit, transactions, describeTags } = this.deps;
    return transactions.run(async () => {
      const { song } = await this.locked(songId);
      const result = changeSongTags(song, tagging);
      if (!result.ok) throw new ApplicationError('conflict', result.error);
      if (!result.value) return;
      await catalog.saveSongTags(songId, result.value);
      await audit.record({
        actorId: moderator.id,
        action: 'tags-changed',
        songId,
        versionId: null,
        note: describeTags(result.value),
      });
    });
  }

  /** Principal ou versão de outra (BR58): vale na hora no campo "Versões" e na busca. */
  setVersionOf(moderator: User, songId: string, choice: VersionChoice | null): Promise<void> {
    const { catalog, audit, transactions, describeVersionOf } = this.deps;
    return transactions.run(async () => {
      await catalog.lockGroups();
      const { song } = await this.locked(songId);
      if (song.status === 'removed') throw new ApplicationError('conflict', 'song-removed');
      const versionOf = await catalog.setVersionOf(songId, choice);
      await audit.record({
        actorId: moderator.id,
        action: 'tags-changed',
        songId,
        versionId: null,
        note: describeVersionOf(versionOf),
      });
    });
  }

  private async locked(songId: string): Promise<CatalogEntry> {
    return requireFound(await this.deps.catalog.lockEntry(songId));
  }

  private async namesOf(userIds: readonly string[]) {
    const names = await this.deps.accounts.displayNames(userIds);
    return (userId: string | undefined) =>
      (userId && names.get(userId)) || this.deps.removedAccountName;
  }
}

function describeReport(
  report: SongReport,
  song: CatalogSong,
  nameOf: (userId: string) => string,
): ModerationReport {
  return { report, song, reporterName: nameOf(report.reporterId) };
}
