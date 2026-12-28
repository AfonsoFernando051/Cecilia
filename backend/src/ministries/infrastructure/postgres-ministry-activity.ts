import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';

const instant = (at: Date) => at.toISOString();

/** Participação e convites dos ministérios de grupo, para o relatório de uso (BR57). */
@Injectable()
export class PostgresMinistryActivity {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async groupMembers(): Promise<Array<{ ministryId: string; accountId: string }>> {
    const { rows } = await this.db.query<{ ministryId: string; accountId: string }>(
      `SELECT member.ministry_id AS "ministryId", member.user_id AS "accountId"
       FROM ministry_members member
       JOIN ministries ministry ON ministry.id = member.ministry_id
       WHERE member.status = 'active' AND ministry.kind = 'group'`,
      [],
    );
    return rows;
  }

  async invitations(): Promise<Array<{ accountId: string; at: string }>> {
    const { rows } = await this.db.query<{ accountId: string; at: Date }>(
      'SELECT created_by AS "accountId", created_at AS at FROM invitations',
      [],
    );
    return rows.map(({ accountId, at }) => ({ accountId, at: instant(at) }));
  }

  /** Quem cria o ministério não entra nele: já nasce dentro. */
  async entries(): Promise<Array<{ accountId: string; at: string }>> {
    const { rows } = await this.db.query<{ accountId: string; at: Date }>(
      `SELECT member.user_id AS "accountId", member.joined_at AS at
       FROM ministry_members member
       JOIN ministries ministry ON ministry.id = member.ministry_id
       WHERE member.joined_at IS NOT NULL AND ministry.kind = 'group'
         AND member.user_id <> ministry.created_by`,
      [],
    );
    return rows.map(({ accountId, at }) => ({ accountId, at: instant(at) }));
  }

  /** Vale qualquer vínculo com data, inclusive o do espaço pessoal, que toda conta nova cria. */
  async entriesKnownSince(): Promise<string | null> {
    const { rows } = await this.db.query<{ since: Date | null }>(
      'SELECT min(joined_at) AS since FROM ministry_members',
      [],
    );
    const since = rows[0]?.since;
    return since ? instant(since) : null;
  }
}
