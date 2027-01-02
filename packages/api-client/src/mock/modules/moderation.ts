import {
  artistCredit,
  changeSongLinks,
  changeSongTags,
  reviewVersion,
  splitVersions,
  takeDownSong,
  type AuditAction,
  type CatalogEntry,
  type CatalogSong,
  type SongReport,
  type User,
} from '@missa/domain';
import { resolveArtists } from './artist-credit';
import { createSongGroups } from './song-groups';
import { createTemplateSubmissions, toPublicTemplate } from './template-submissions';
import { ApiError } from '../../errors';
import type { ModerationApi, ModerationReport, ModerationSubmission } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

export function createModerationApi(ctx: MockContext): ModerationApi {
  /** Moderação é global e separada dos papéis de ministério (BR02). */
  const requireModerator = async (): Promise<User> => {
    await ctx.simulate();
    const user = ctx.requireUser();
    if (!user.isModerator) throw new ApiError('forbidden');
    return user;
  };

  const groups = createSongGroups(ctx);
  const templates = createTemplateSubmissions(ctx);
  const findEntry = (songId: string): CatalogEntry => {
    const entry = ctx.db().songs.find((candidate) => candidate.song.id === songId);
    if (!entry) throw new ApiError('not_found');
    return entry;
  };

  const nameOf = (userId: string | undefined) =>
    ctx.db().users.find((user) => user.id === userId)?.displayName ?? null;

  const senderOf = (versionId: string, song: CatalogSong) =>
    ctx.db().versionCreators.get(versionId) ?? song.submittedBy;

  const openReports = (songId?: string): readonly SongReport[] =>
    ctx
      .db()
      .reports.filter(
        (report) => report.status === 'open' && (songId === undefined || report.songId === songId),
      );

  const describeReport = (report: SongReport): ModerationReport => ({
    report,
    song: findEntry(report.songId).song,
    reporterName: nameOf(report.reporterId) ?? 'Conta removida',
  });

  const save = (changed: CatalogEntry) => {
    const db = ctx.db();
    db.songs = db.songs.map((entry) => (entry.song.id === changed.song.id ? changed : entry));
  };

  const closeReports = (songId: string, status: 'dismissed' | 'upheld') => {
    const db = ctx.db();
    db.reports = db.reports.map((report) =>
      report.songId === songId && report.status === 'open' ? { ...report, status } : report,
    );
  };

  const record = (
    actor: User,
    action: AuditAction,
    entry: CatalogEntry,
    note: string,
    versionId?: string,
  ) => {
    ctx.db().audit.unshift({
      id: ctx.createId('audit'),
      at: ctx.now().toISOString(),
      actorName: actor.displayName,
      action,
      songId: entry.song.id,
      songTitle: entry.song.title,
      note: note.trim(),
      ...(versionId ? { versionId } : {}),
    });
  };

  const requireReason = (reason: string) => {
    if (!reason.trim()) throw new ApiError('validation', 'missing-reason');
  };

  return {
    async templates() {
      const user = await requireModerator();
      const approved = templates.withStatus('approved');
      const publicOf = (templateId: string) =>
        approved.find((submission) => submission.templateId === templateId);
      return copy({
        submissions: templates.withStatus('pending').map((submission) => {
          const inUse = publicOf(submission.templateId);
          return {
            template: toPublicTemplate(submission),
            submittedAt: submission.submittedAt,
            authorName: nameOf(submission.ownerId) ?? 'Conta removida',
            ownSubmission: submission.ownerId === user.id,
            published: inUse ? toPublicTemplate(inUse) : null,
          };
        }),
        published: approved.map((submission) => ({
          template: toPublicTemplate(submission),
          authorName: nameOf(submission.ownerId),
        })),
        history: ctx.db().templateAudit.map(({ submissionId, ...entry }) => ({
          ...entry,
          templateName:
            ctx.db().templateSubmissions.find(({ id }) => id === submissionId)?.name ?? null,
        })),
      });
    },
    async reviewTemplate(submissionId, decision) {
      const user = await requireModerator();
      if (decision.kind === 'reject') requireReason(decision.reason);
      const sent = templates.require(submissionId, 'pending', 'template-not-in-review');
      if (decision.kind === 'reject') {
        templates.setStatus(submissionId, 'rejected', decision.reason.trim());
        templates.record(user, 'template-rejected', sent, decision.reason);
        return;
      }
      const previous = templates
        .ofTemplate(sent.templateId)
        .find(({ status }) => status === 'approved');
      if (previous) templates.setStatus(previous.id, 'replaced');
      templates.setStatus(submissionId, 'approved');
      templates.record(user, 'template-approved', sent, 'Template aprovado.');
    },
    async takeDownTemplate(submissionId, reason) {
      const user = await requireModerator();
      requireReason(reason);
      const sent = templates.require(submissionId, 'approved', 'template-not-shared');
      templates.setStatus(submissionId, 'taken-down', reason.trim());
      templates.record(user, 'template-taken-down', sent, reason);
    },
    async queue() {
      await requireModerator();
      const submissions: ModerationSubmission[] = ctx
        .db()
        .songs.filter((entry) => entry.song.status !== 'removed')
        .flatMap(({ song, versions }) =>
          versions
            .filter((version) => version.status === 'pending')
            .map((version) => ({
              kind: song.status === 'pending' ? ('new-song' as const) : ('new-version' as const),
              song,
              version,
              // Quem criou a versão: a moderação também propõe (BR06).
              authorName: nameOf(senderOf(version.id, song)) ?? 'Conta removida',
            })),
        )
        // Mais antiga primeiro: é a que espera há mais tempo.
        .sort((a, b) => a.version.createdAt.localeCompare(b.version.createdAt));
      return copy({
        submissions,
        reports: openReports().map(describeReport),
        history: ctx.db().audit,
      });
    },
    async get(songId) {
      const user = await requireModerator();
      const { song, versions } = findEntry(songId);
      const { current, proposed } = splitVersions(song, versions, {
        userId: user.id,
        isModerator: true,
      });
      const isNew = song.status === 'pending';
      const inUse = isNew ? null : (current.at(-1) ?? null);
      const pending = isNew ? (versions.find((v) => v.status === 'pending') ?? null) : proposed;
      // Com uma versão em análise, quem a criou; sem ela, quem enviou a música (BR06, BR22).
      const sender = pending ? senderOf(pending.id, song) : song.submittedBy;
      return copy({
        song: groups.describe(song),
        authorName: nameOf(sender),
        ownSubmission: sender === user.id,
        published: inUse,
        pending,
        reports: openReports(songId).map(describeReport),
      });
    },
    async review(songId, versionId, decision) {
      const user = await requireModerator();
      const entry = findEntry(songId);
      const result = reviewVersion(entry, versionId, decision);
      if (!result.ok) {
        throw new ApiError(
          result.error === 'not-pending' ? 'conflict' : 'validation',
          result.error,
        );
      }
      const names = result.value.versions.find(
        (v) => v.id === versionId && v.status === 'published',
      )?.proposedArtists;
      save(
        names
          ? {
              ...result.value,
              song: {
                ...result.value.song,
                artist: artistCredit(names),
                artists: resolveArtists(ctx, names),
              },
            }
          : result.value,
      );
      record(
        user,
        decision.kind === 'approve' ? 'version-approved' : 'version-rejected',
        result.value,
        decision.kind === 'approve' ? 'Versão aprovada.' : decision.reason,
        versionId,
      );
      // Os links que vieram com a versão só valem na música depois de aprovados (BR19).
      const linked = changeSongLinks(entry.song, result.value.song.links);
      if (decision.kind === 'approve' && linked.ok && linked.value) {
        record(user, 'links-changed', result.value, linked.value.note, versionId);
      }
      // Assim como as marcações (BR21).
      const tagged = changeSongTags(entry.song, result.value.song.tags);
      if (decision.kind === 'approve' && tagged.ok && tagged.value) {
        record(user, 'tags-changed', result.value, ctx.describeTags(tagged.value), versionId);
      }
    },
    async takeDown(songId, reason) {
      const user = await requireModerator();
      requireReason(reason);
      const result = takeDownSong(findEntry(songId));
      if (!result.ok) throw new ApiError('conflict', result.error);
      save(result.value);
      closeReports(songId, 'upheld');
      record(user, 'song-taken-down', result.value, reason);
    },
    async dismissReports(songId, reason) {
      const user = await requireModerator();
      requireReason(reason);
      const entry = findEntry(songId);
      if (openReports(songId).length === 0) throw new ApiError('conflict', 'no-open-report');
      closeReports(songId, 'dismissed');
      record(user, 'reports-dismissed', entry, reason);
    },
    async setSongLinks(songId, links) {
      const user = await requireModerator();
      const entry = findEntry(songId);
      const result = changeSongLinks(entry.song, links);
      if (!result.ok) {
        throw new ApiError(
          result.error === 'song-removed' ? 'conflict' : 'validation',
          result.error,
        );
      }
      if (!result.value) return;
      const changed = { ...entry, song: { ...entry.song, links: result.value.links } };
      save(changed);
      record(user, 'links-changed', changed, result.value.note);
    },
    async setSongTags(songId, tagging) {
      const user = await requireModerator();
      const entry = findEntry(songId);
      const result = changeSongTags(entry.song, tagging);
      if (!result.ok) throw new ApiError('conflict', result.error);
      if (!result.value) return;
      const changed = { ...entry, song: { ...entry.song, tags: result.value } };
      save(changed);
      record(user, 'tags-changed', changed, ctx.describeTags(result.value));
    },
    async setVersionOf(songId, choice) {
      const user = await requireModerator();
      const entry = findEntry(songId);
      if (entry.song.status === 'removed') throw new ApiError('conflict', 'song-removed');
      groups.assign(songId, choice);
      const main = groups.versionOf(songId)?.main;
      record(user, 'tags-changed', entry, main ? `Versão de: ${main.title}` : 'Principal');
    },
  };
}
