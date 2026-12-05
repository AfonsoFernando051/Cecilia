import type { SongReport } from '@missa/domain';
import type { Queryable } from '../database/database';

type ReportRow = Omit<SongReport, 'createdAt'> & { readonly createdAt: Date };

/** Denúncias abertas, de uma música ou de todo o catálogo. */
export async function openReports(db: Queryable, songId?: string): Promise<SongReport[]> {
  const { rows } = await db.query<ReportRow>(
    `SELECT id, song_id AS "songId", reporter_id AS "reporterId", reason, status,
            created_at AS "createdAt"
     FROM song_reports
     WHERE status = 'open' AND ($1::uuid IS NULL OR song_id = $1)
     ORDER BY created_at, id`,
    [songId ?? null],
  );
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function closeReports(
  tx: Queryable,
  songId: string,
  status: 'dismissed' | 'upheld',
): Promise<void> {
  await tx.query("UPDATE song_reports SET status = $2 WHERE song_id = $1 AND status = 'open'", [
    songId,
    status,
  ]);
}

export async function insertReport(tx: Queryable, report: SongReport): Promise<void> {
  await tx.query(
    `INSERT INTO song_reports (id, song_id, reporter_id, reason, status, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [report.id, report.songId, report.reporterId, report.reason, report.status, report.createdAt],
  );
}
