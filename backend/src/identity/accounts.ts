import type { User } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../database/database';

export interface VerifiedIdentity {
  readonly issuer: string;
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
}

const userColumns = 'id, display_name AS "displayName", email, is_moderator AS "isModerator"';

@Injectable()
export class Accounts {
  constructor(@Inject(Database) private readonly database: Database) {}

  async findOrCreate(identity: VerifiedIdentity): Promise<User> {
    const identityKey = [identity.issuer, identity.subject];
    const select = `SELECT ${userColumns} FROM users WHERE auth_issuer = $1 AND auth_subject = $2`;
    const existing = await this.database.query<User>(select, identityKey);
    if (existing.rows[0]) return existing.rows[0];

    const inserted = await this.database.query<User>(
      `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (auth_issuer, auth_subject) DO NOTHING
       RETURNING ${userColumns}`,
      [...identityKey, identity.email, identity.displayName],
    );
    if (inserted.rows[0]) return inserted.rows[0];

    // The concurrent insert has committed by the time ON CONFLICT returns.
    const concurrent = await this.database.query<User>(select, identityKey);
    if (!concurrent.rows[0]) throw new Error('Provisioned account could not be loaded');
    return concurrent.rows[0];
  }
}
