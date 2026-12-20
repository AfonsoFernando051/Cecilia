import { randomUUID } from 'node:crypto';
import type { Harness } from './harness';

/** A sessão do token de acesso, para conferir a inscrição gravada ou encerrar a sessão. */
export const sessionOf = (token: string) => {
  const payload = token.split('.')[1] ?? '';
  return (JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sid: string }).sid;
};

export interface EventOptions {
  /** Quando o evento começa, a partir do relógio do banco. */
  readonly startsInMs: number;
  readonly status?: 'scheduled' | 'cancelled';
  readonly finished?: boolean;
  readonly seriesId?: string;
  readonly title?: string;
}

/**
 * Eventos e publicações gravados direto no banco, para a rodada dos avisos: o evento nasce 30
 * dias antes, e os instantes previstos dele contam (BR44). `harness` é lido a cada uso.
 */
export function reminderFixtures(harness: () => Harness) {
  async function insertEvent(ministryId: string, createdBy: string, options: EventOptions) {
    const { rows } = await harness().database.query<{ id: string }>(
      `INSERT INTO events (ministry_id, type, title, starts_at, timezone, location, status,
                           created_by, created_at, finished_at, series_id)
       VALUES ($1, 'mass', $2, now() + $3 * interval '1 millisecond', 'America/Sao_Paulo',
               'Matriz', $4, $5, now() - interval '30 days',
               CASE WHEN $6 THEN now() END, $7)
       RETURNING id`,
      [
        ministryId,
        options.title ?? 'Missa das 17h',
        options.startsInMs,
        options.status ?? 'scheduled',
        createdBy,
        options.finished ?? false,
        options.seriesId ?? null,
      ],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error('Evento não gravado');
    return id;
  }

  async function publish(eventId: string, userId: string) {
    await harness().database.query('INSERT INTO setlists (event_id) VALUES ($1)', [eventId]);
    await harness().database.query(
      `INSERT INTO setlist_revisions (id, event_id, number, published_by, published_at,
                                      idempotency_key)
       VALUES ($1, $2, 1, $3, now(), $4)`,
      [randomUUID(), eventId, userId, randomUUID()],
    );
  }

  return { insertEvent, publish };
}
