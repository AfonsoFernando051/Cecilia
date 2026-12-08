import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { AccountMemberships, MinistryOfAccount } from '../../identity';
import { PostgresMemberships } from './postgres-memberships';

/**
 * O que a exclusão de conta precisa dos ministérios (ADR-022). A porta é de `identity`; o
 * SQL fica aqui, com quem é dono das tabelas.
 */
@Injectable()
export class PostgresAccountMemberships implements AccountMemberships {
  constructor(
    @Inject(Database) private readonly db: Queryable,
    @Inject(PostgresMemberships) private readonly memberships: PostgresMemberships,
  ) {}

  async lockMinistriesOf(userId: string): Promise<MinistryOfAccount[]> {
    // Mesma trava das mudanças de membros, sempre na mesma ordem.
    const ministries = await this.db.query<{ id: string }>(
      `SELECT id FROM ministries
       WHERE id IN (SELECT ministry_id FROM ministry_members
                    WHERE user_id = $1 AND status = 'active')
       ORDER BY id FOR UPDATE`,
      [userId],
    );
    const found: MinistryOfAccount[] = [];
    for (const { id } of ministries.rows) {
      const returning = await this.db.query<{ userId: string }>(
        `SELECT user_id AS "userId" FROM ministry_members
         WHERE ministry_id = $1 AND awaiting_return`,
        [id],
      );
      found.push({
        id,
        ...(await this.memberships.load(id)),
        returningUserIds: returning.rows.map((row) => row.userId),
      });
    }
    return found;
  }

  async suspend(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE ministry_members SET status = 'revoked', awaiting_return = true
       WHERE user_id = $1 AND status = 'active'`,
      [userId],
    );
  }

  async restore(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE ministry_members SET status = 'active', awaiting_return = false
       WHERE user_id = $1 AND awaiting_return`,
      [userId],
    );
  }

  async forget(userId: string): Promise<void> {
    // Revoga também um vínculo ganho no instante do pedido, que a suspensão não alcançou.
    await this.db.query(
      `UPDATE ministry_members SET status = 'revoked', awaiting_return = false
       WHERE user_id = $1`,
      [userId],
    );
  }

  async personalSpaceOf(userId: string): Promise<string | null> {
    const { rows } = await this.db.query<{ id: string }>(
      "SELECT id FROM ministries WHERE created_by = $1 AND kind = 'personal' FOR UPDATE",
      [userId],
    );
    return rows[0]?.id ?? null;
  }

  async dissolve(ministryId: string): Promise<void> {
    await this.db.query('DELETE FROM invitations WHERE ministry_id = $1', [ministryId]);
    await this.db.query('DELETE FROM ministry_members WHERE ministry_id = $1', [ministryId]);
    await this.db.query(
      `DELETE FROM role_permissions WHERE role_id IN
         (SELECT id FROM ministry_roles WHERE ministry_id = $1)`,
      [ministryId],
    );
    await this.db.query('DELETE FROM ministry_roles WHERE ministry_id = $1', [ministryId]);
    await this.db.query('DELETE FROM ministries WHERE id = $1', [ministryId]);
  }

  async revokePendingInvitations(ministryId: string): Promise<void> {
    await this.db.query(
      "UPDATE invitations SET status = 'revoked' WHERE ministry_id = $1 AND status = 'pending'",
      [ministryId],
    );
  }
}
