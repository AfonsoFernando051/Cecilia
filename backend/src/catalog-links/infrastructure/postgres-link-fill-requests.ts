import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { LinkFillRequest, LinkFillRequests } from '../application/ports';

const COLUMNS = `id, requested_by AS "requestedBy", requested_at AS "requestedAt", state,
  filled_youtube AS "filledYoutube", filled_spotify AS "filledSpotify", failed,
  paused_youtube_until AS "pausedYoutube", paused_spotify_until AS "pausedSpotify",
  completed_at AS "completedAt"`;

interface Row {
  readonly id: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  readonly state: LinkFillRequest['state'];
  readonly filledYoutube: number;
  readonly filledSpotify: number;
  readonly failed: number;
  readonly pausedYoutube: Date | null;
  readonly pausedSpotify: Date | null;
  readonly completedAt: Date | null;
}

const toRequest = (row: Row | undefined): LinkFillRequest | null =>
  row
    ? {
        id: row.id,
        requestedBy: row.requestedBy,
        requestedAt: row.requestedAt,
        state: row.state,
        filled: { youtube: row.filledYoutube, spotify: row.filledSpotify },
        failed: row.failed,
        pausedUntil: { youtube: row.pausedYoutube, spotify: row.pausedSpotify },
        completedAt: row.completedAt,
      }
    : null;

/** Pedidos de preenchimento em `catalog_link_requests`, no máximo um aberto (ADR-032). */
@Injectable()
export class PostgresLinkFillRequests implements LinkFillRequests {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async open() {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM catalog_link_requests WHERE state = 'open'`,
      [],
    );
    return toRequest(rows[0]);
  }

  async latest() {
    const { rows } = await this.db.query<Row>(
      `SELECT ${COLUMNS} FROM catalog_link_requests ORDER BY requested_at DESC, id DESC LIMIT 1`,
      [],
    );
    return toRequest(rows[0]);
  }

  /** Dois pedidos ao mesmo tempo ficam com o primeiro: o índice único admite um só aberto. */
  async create(request: LinkFillRequest) {
    await this.db.query(
      `INSERT INTO catalog_link_requests (id, requested_by, requested_at, state)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ((true)) WHERE state = 'open' DO NOTHING`,
      [request.id, request.requestedBy, request.requestedAt, request.state],
    );
  }

  async save(request: LinkFillRequest) {
    await this.db.query(
      `UPDATE catalog_link_requests
       SET state = $2, filled_youtube = $3, filled_spotify = $4, failed = $5,
           paused_youtube_until = $6, paused_spotify_until = $7, completed_at = $8
       WHERE id = $1`,
      [
        request.id,
        request.state,
        request.filled.youtube,
        request.filled.spotify,
        request.failed,
        request.pausedUntil.youtube,
        request.pausedUntil.spotify,
        request.completedAt,
      ],
    );
  }
}
