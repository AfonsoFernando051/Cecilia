import type { CatalogSong } from '../catalog/types';
import { fail, ok, type Result } from '../shared/result';

export type ReportStatus = 'open' | 'dismissed' | 'upheld';

export interface SongReport {
  readonly id: string;
  readonly songId: string;
  readonly reporterId: string;
  readonly reason: string;
  readonly createdAt: string;
  readonly status: ReportStatus;
}

export type ReportError = 'not-published' | 'missing-reason' | 'already-reported';

export interface ReportInput {
  readonly id: string;
  readonly song: CatalogSong;
  readonly reports: readonly SongReport[];
  readonly reporterId: string;
  readonly reason: string;
  readonly createdAt: string;
}

/** Denúncia de uma música publicada; uma aberta por pessoa e música (RF09). */
export function fileReport({
  id,
  song,
  reports,
  reporterId,
  reason,
  createdAt,
}: ReportInput): Result<SongReport, ReportError> {
  if (song.status !== 'published') return fail('not-published');
  const text = reason.trim();
  if (!text) return fail('missing-reason');
  const alreadyOpen = reports.some(
    (report) =>
      report.songId === song.id && report.reporterId === reporterId && report.status === 'open',
  );
  if (alreadyOpen) return fail('already-reported');
  return ok({ id, songId: song.id, reporterId, reason: text, createdAt, status: 'open' });
}
