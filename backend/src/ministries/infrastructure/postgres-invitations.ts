import type { Invitation } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { InvitationFilter, InvitationRepository, NewInvitation } from '../application/ports';

/** Sem `token_hash`: o hash nunca sai do banco. */
const INVITATION_COLUMNS = `id, ministry_id AS "ministryId", role_id AS "roleId",
  status, created_at AS "createdAt", expires_at AS "expiresAt"`;

interface InvitationRow extends Omit<Invitation, 'createdAt' | 'expiresAt'> {
  readonly createdAt: Date;
  readonly expiresAt: Date | null;
}

function toInvitation({ createdAt, expiresAt, ...invitation }: InvitationRow): Invitation {
  return {
    ...invitation,
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt?.toISOString() ?? null,
  };
}

function condition(filter: InvitationFilter): { where: string; values: string[] } {
  if ('codeHash' in filter) return { where: 'token_hash = $1', values: [filter.codeHash] };
  if ('invitationId' in filter) {
    return {
      where: 'ministry_id = $1 AND id = $2',
      values: [filter.ministryId, filter.invitationId],
    };
  }
  return { where: 'ministry_id = $1', values: [filter.ministryId] };
}

@Injectable()
export class PostgresInvitations implements InvitationRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async find(filter: InvitationFilter): Promise<Invitation[]> {
    const { where, values } = condition(filter);
    const { rows } = await this.db.query<InvitationRow>(
      `SELECT ${INVITATION_COLUMNS} FROM invitations WHERE ${where} ORDER BY created_at, id`,
      values,
    );
    return rows.map(toInvitation);
  }

  async insert(invitation: NewInvitation): Promise<Invitation> {
    const { rows } = await this.db.query<InvitationRow>(
      // clock_timestamp(): now() é o início da transação, antes da espera pela trava (BR13).
      `INSERT INTO invitations (ministry_id, role_id, token_hash, created_by, created_at)
       VALUES ($1, $2, $3, $4, clock_timestamp())
       RETURNING ${INVITATION_COLUMNS}`,
      [invitation.ministryId, invitation.roleId, invitation.codeHash, invitation.createdBy],
    );
    if (!rows[0]) throw new Error('Created invitation could not be loaded');
    return toInvitation(rows[0]);
  }

  async markRevoked(invitationId: string): Promise<void> {
    await this.db.query("UPDATE invitations SET status = 'revoked' WHERE id = $1", [invitationId]);
  }

  async now(): Promise<Date> {
    const { rows } = await this.db.query<{ now: Date }>('SELECT now() AS now', []);
    return rows[0]?.now ?? new Date();
  }
}
