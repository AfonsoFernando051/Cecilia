import type { Invitation } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type { InvitationFilter, InvitationRepository, NewInvitation } from '../application/ports';

/** Sem `token_hash`: o hash nunca sai do banco. */
const INVITATION_COLUMNS = `id, ministry_id AS "ministryId", role_id AS "roleId",
  status, expires_at AS "expiresAt"`;

interface InvitationRow extends Omit<Invitation, 'expiresAt'> {
  readonly expiresAt: Date;
}

function toInvitation({ expiresAt, ...invitation }: InvitationRow): Invitation {
  return { ...invitation, expiresAt: expiresAt.toISOString() };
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
      `INSERT INTO invitations (ministry_id, role_id, token_hash, created_by, expires_at)
       VALUES ($1, $2, $3, $4, now() + make_interval(days => $5))
       RETURNING ${INVITATION_COLUMNS}`,
      [
        invitation.ministryId,
        invitation.roleId,
        invitation.codeHash,
        invitation.createdBy,
        invitation.validityDays,
      ],
    );
    if (!rows[0]) throw new Error('Created invitation could not be loaded');
    return toInvitation(rows[0]);
  }

  async markRevoked(invitationId: string): Promise<void> {
    await this.db.query("UPDATE invitations SET status = 'revoked' WHERE id = $1", [invitationId]);
  }

  async markAccepted(invitationId: string, userId: string): Promise<void> {
    await this.db.query(
      `UPDATE invitations SET status = 'accepted', accepted_by = $2, accepted_at = now()
       WHERE id = $1`,
      [invitationId, userId],
    );
  }

  async now(): Promise<Date> {
    const { rows } = await this.db.query<{ now: Date }>('SELECT now() AS now', []);
    return rows[0]?.now ?? new Date();
  }
}
