import type { AuditAction, ReviewDecision, SongReport, TemplateAuditAction } from '@missa/domain';
import type {
  AuditEntry,
  ModerationApi,
  ModerationCase,
  ModerationQueue,
  ModerationReport,
  ModerationSubmission,
  TemplateAuditEntry,
  TemplateModeration,
  TemplateSubmission,
} from '../ports';
import { requester, type Send } from './http';
import { isKnownType, parsePublicTemplate } from './moment-templates';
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

const TEMPLATE_ACTIONS: readonly TemplateAuditAction[] = [
  'template-approved',
  'template-rejected',
  'template-taken-down',
];

function parseTemplateSubmission(value: unknown): TemplateSubmission {
  const entry = record(value);
  return {
    template: parsePublicTemplate(entry.template),
    submittedAt: text(entry.submittedAt),
    authorName: text(entry.authorName),
    ownSubmission: flag(entry.ownSubmission),
    published: nullable((published) => {
      const { name, description, moments } = parsePublicTemplate(published);
      return { name, description, moments };
    })(entry.published),
  };
}

function parseTemplateAudit(value: unknown): TemplateAuditEntry {
  const entry = record(value);
  return {
    id: text(entry.id),
    at: text(entry.at),
    actorName: text(entry.actorName),
    action: oneOf(TEMPLATE_ACTIONS, entry.action),
    templateName: nullable(text)(entry.templateName),
    note: text(entry.note),
  };
}

/** O que esta versão não conhece fica de fora, em vez de esconder o resto. */
function parseTemplateModeration(value: unknown): TemplateModeration {
  const desk = record(value);
  const rows = listOf((item) => item);
  const known = (item: unknown) => isKnownType(record(item).template);
  return {
    submissions: rows(desk.submissions).filter(known).map(parseTemplateSubmission),
    published: rows(desk.published)
      .filter(known)
      .map((item) => {
        const { template, authorName } = record(item);
        return {
          template: parsePublicTemplate(template),
          authorName: nullable(text)(authorName),
        };
      }),
    history: rows(desk.history)
      .filter((item) => TEMPLATE_ACTIONS.some((action) => action === record(item).action))
      .map(parseTemplateAudit),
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
    templates: () => ask('/moderation/moment-templates', parseTemplateModeration),
    reviewTemplate: (submissionId, decision) =>
      ask(
        `/moderation/moment-templates/submissions/${encodeURIComponent(submissionId)}/review`,
        done,
        { method: 'POST', body: decisionBody(decision) },
        204,
      ),
    takeDownTemplate: (submissionId, reason) =>
      ask(
        `/moderation/moment-templates/${encodeURIComponent(submissionId)}/take-down`,
        done,
        { method: 'POST', body: { reason } },
        204,
      ),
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
