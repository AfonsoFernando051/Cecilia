import type { SongReport } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { ReportRepository } from '../application/ports';

type ReportRow = Omit<SongReport, 'createdAt'> & { readonly createdAt: Date };

@Injectable()
export class PostgresReports implements ReportRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async open(songId?: string): Promise<SongReport[]> {
    const { rows } = await this.db.query<ReportRow>(
      `SELECT id, song_id AS "songId", reporter_id AS "reporterId", reason, status,
              created_at AS "createdAt"
       FROM song_reports
       WHERE status = 'open' AND ($1::uuid IS NULL OR song_id = $1)
       ORDER BY created_at, id`,
      [songId ?? null],
    );
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  async close(songId: string, status: 'dismissed' | 'upheld'): Promise<void> {
    await this.db.query(
      "UPDATE song_reports SET status = $2 WHERE song_id = $1 AND status = 'open'",
      [songId, status],
    );
  }

  async insert(report: SongReport): Promise<void> {
    await this.db.query(
      `INSERT INTO song_reports (id, song_id, reporter_id, reason, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [report.id, report.songId, report.reporterId, report.reason, report.status, report.createdAt],
    );
  }
}
