import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { LinkCandidates, SearchJournal } from '../application/ports';
import type { LinkProvider } from '../application/recording-match';

/** Diário das buscas em `catalog_link_searches` (ADR-032). */
@Injectable()
export class PostgresSearchJournal implements SearchJournal {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async record(provider: LinkProvider, songId: string, candidates: LinkCandidates, at: Date) {
    await this.db.query(
      `INSERT INTO catalog_link_searches (provider, song_id, candidates, searched_at)
       VALUES ($1, $2, $3::jsonb, $4)
       ON CONFLICT (provider, song_id)
       DO UPDATE SET candidates = EXCLUDED.candidates, searched_at = EXCLUDED.searched_at`,
      [provider, songId, JSON.stringify(candidates), at],
    );
  }

  async searchesSince(provider: LinkProvider, since: Date) {
    const { rows } = await this.db.query<{ total: number }>(
      `SELECT count(*)::integer AS total FROM catalog_link_searches
       WHERE provider = $1 AND searched_at >= $2`,
      [provider, since],
    );
    return rows[0]?.total ?? 0;
  }

  async answers(provider: LinkProvider, songIds: readonly string[]) {
    if (songIds.length === 0) return new Map<string, LinkCandidates>();
    const { rows } = await this.db.query<{ songId: string; candidates: LinkCandidates }>(
      `SELECT song_id AS "songId", candidates FROM catalog_link_searches
       WHERE provider = $1 AND song_id = ANY($2::uuid[])`,
      [provider, songIds],
    );
    return new Map(rows.map(({ songId, candidates }) => [songId, candidates]));
  }
}
