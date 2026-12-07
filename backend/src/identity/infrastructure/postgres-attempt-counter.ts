import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { AttemptCount, AttemptCounter } from '../application/ports';
import { NodeSecrets } from './node-secrets';

const secrets = new NodeSecrets();

/** A chave é um hash: a tabela não guarda e-mails nem endereços. */
const bucketOf = (key: readonly string[]) => secrets.hash(JSON.stringify(key));

@Injectable()
export class PostgresAttemptCounter implements AttemptCounter {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async count(key: readonly string[], windowSeconds: number): Promise<AttemptCount | null> {
    const { rows } = await this.db.query<{ count: number; retryAfter: number }>(
      `INSERT INTO auth_attempts AS current (bucket, window_started_at, attempts)
       VALUES ($1, now(), 1)
       ON CONFLICT (bucket) DO UPDATE SET
         attempts = CASE WHEN current.window_started_at <= now() - make_interval(secs => $2)
                    THEN 1 ELSE current.attempts + 1 END,
         window_started_at = CASE
                    WHEN current.window_started_at <= now() - make_interval(secs => $2)
                    THEN now() ELSE current.window_started_at END
       RETURNING attempts AS count,
         ceil(extract(epoch FROM window_started_at + make_interval(secs => $2) - now()))::int
           AS "retryAfter"`,
      [bucketOf(key), windowSeconds],
    );
    const [current] = rows;
    return current ? { attempts: current.count, retryAfterSeconds: current.retryAfter } : null;
  }

  async discardOlderThan(seconds: number): Promise<void> {
    await this.db.query(
      'DELETE FROM auth_attempts WHERE window_started_at <= now() - make_interval(secs => $1)',
      [seconds],
    );
  }

  async forget(key: readonly string[]): Promise<void> {
    await this.db.query('DELETE FROM auth_attempts WHERE bucket = $1', [bucketOf(key)]);
  }
}
