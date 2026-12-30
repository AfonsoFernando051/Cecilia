import type { AuditAction, ReviewDecision, SongReport } from '@missa/domain';
import type {
  AuditEntry,
  ModerationApi,
  ModerationCase,
  ModerationQueue,
  ModerationReport,
  ModerationSubmission,
} from '../ports';
import { requester, type Send } from './http';
import { flag, listOf, nullable, oneOf, record, text } from './responses';
import { parseSong, parseVersion } from './songs';

const ACTIONS: readonly AuditAction[] = [
  'version-approved',
  'version-rejected',
  'song-taken-down',
  'reports-dismissed',
  'links-changed',
  'tags-changed',
];

function parseReport(value: unknown): SongReport {
  const report = record(value);
  return {
    id: text(report.id),
    songId: text(report.songId),
    reporterId: text(report.reporterId),
    reason: text(report.reason),
    createdAt: text(report.createdAt),
    status: oneOf(['open', 'dismissed', 'upheld'], report.status),
  };
}

function parseModerationReport(value: unknown): ModerationReport {
  const entry = record(value);
  return {
    report: parseReport(entry.report),
    song: parseSong(entry.song),
    reporterName: text(entry.reporterName),
  };
}

function parseSubmission(value: unknown): ModerationSubmission {
  const entry = record(value);
  return {
    kind: oneOf(['new-song', 'new-version'], entry.kind),
    song: parseSong(entry.song),
    version: parseVersion(entry.version),
    authorName: text(entry.authorName),
  };
}

function parseAudit(value: unknown): AuditEntry {
  const entry = record(value);
  return {
    id: text(entry.id),
    at: text(entry.at),
    actorName: text(entry.actorName),
    action: oneOf(ACTIONS, entry.action),
    songId: text(entry.songId),
    songTitle: text(entry.songTitle),
    ...(entry.versionId === undefined ? {} : { versionId: text(entry.versionId) }),
    note: text(entry.note),
  };
}

function parseQueue(value: unknown): ModerationQueue {
  const queue = record(value);
  return {
    submissions: listOf(parseSubmission)(queue.submissions),
    reports: listOf(parseModerationReport)(queue.reports),
    history: listOf(parseAudit)(queue.history),
  };
}

function parseCase(value: unknown): ModerationCase {
  const found = record(value);
  return {
    song: parseSong(found.song),
    authorName: nullable(text)(found.authorName),
    ownSubmission: flag(found.ownSubmission),
    published: nullable(parseVersion)(found.published),
    pending: nullable(parseVersion)(found.pending),
    reports: listOf(parseModerationReport)(found.reports),
  };
}

/** A API recusa campos desconhecidos na decisão. */
const decisionBody = (decision: ReviewDecision) =>
  decision.kind === 'reject'
    ? { kind: decision.kind, reason: decision.reason }
    : { kind: decision.kind };

const songPath = (songId: string) => `/moderation/songs/${encodeURIComponent(songId)}`;

/** Exclusivo de moderadores globais: o servidor recusa os demais. */
export function createHttpModerationApi(send: Send): ModerationApi {
  const ask = requester(send);
  const done = () => undefined;
  return {
    queue: () => ask('/moderation/queue', parseQueue),
    get: (songId) => ask(songPath(songId), parseCase),
    // A decisão é sobre a versão; a música não entra no caminho.
    review: (_songId, versionId, decision) =>
      ask(
        `/moderation/submissions/${encodeURIComponent(versionId)}/decision`,
        done,
        { method: 'POST', body: decisionBody(decision) },
        204,
      ),
    takeDown: (songId, reason) =>
      ask(`${songPath(songId)}/take-down`, done, { method: 'POST', body: { reason } }, 204),
    dismissReports: (songId, reason) =>
      ask(`${songPath(songId)}/dismiss-reports`, done, { method: 'POST', body: { reason } }, 204),
    setSongLinks: (songId, { youtube, spotify }) =>
      ask(`${songPath(songId)}/links`, done, { method: 'PUT', body: { youtube, spotify } }, 204),
    setSongTags: (songId, { moments, seasons, themes, genres }) =>
      ask(
        `${songPath(songId)}/tags`,
        done,
        { method: 'PUT', body: { moments, seasons, themes, ...(genres ? { genres } : {}) } },
        204,
      ),
    setVersionOf: (songId, choice) =>
      ask(
        `${songPath(songId)}/version-of`,
        done,
        {
          method: 'PUT',
          body: { versionOf: choice && { songId: choice.songId, kind: choice.kind } },
        },
        204,
      ),
  };
}
