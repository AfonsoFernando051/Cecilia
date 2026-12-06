import type { User } from '@missa/domain';
import { Inject, Injectable } from '@nestjs/common';
import { Database } from '../../database/database';
import type { Queryable } from '../../database/database';
import type {
  AccountRepository,
  Credential,
  ExternalIdentity,
  NewAccount,
} from '../application/ports';

const USER_COLUMNS = 'id, display_name AS "displayName", email, is_moderator AS "isModerator"';

@Injectable()
export class PostgresAccounts implements AccountRepository {
  constructor(@Inject(Database) private readonly db: Queryable) {}

  async insert({ displayName, email }: NewAccount): Promise<User> {
    // `auth_issuer` e `auth_subject` distinguem estas contas das do emissor externo antigo.
    const { rows } = await this.db.query<User>(
      `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
       VALUES ('local', gen_random_uuid()::text, $1, $2)
       RETURNING ${USER_COLUMNS}`,
      [email, displayName],
    );
    if (!rows[0]) throw new Error('Created account could not be loaded');
    return rows[0];
  }

  async insertCredential(
    userId: string,
    email: string,
    passwordHash: string | null,
  ): Promise<boolean> {
    const { rowCount } = await this.db.query(
      `INSERT INTO user_credentials (user_id, email, password_hash) VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING`,
      [userId, email, passwordHash],
    );
    return rowCount === 1;
  }

  async findOfIdentity({ issuer, subject }: ExternalIdentity): Promise<User | null> {
    const { rows } = await this.db.query<User>(
      `SELECT ${USER_COLUMNS} FROM users WHERE auth_issuer = $1 AND auth_subject = $2`,
      [issuer, subject],
    );
    return rows[0] ?? null;
  }

  async insertOfIdentity(
    { issuer, subject }: ExternalIdentity,
    { displayName, email }: NewAccount,
  ): Promise<User | null> {
    const { rows } = await this.db.query<User>(
      `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (auth_issuer, auth_subject) DO NOTHING
       RETURNING ${USER_COLUMNS}`,
      [issuer, subject, email, displayName],
    );
    return rows[0] ?? null;
  }

  async isEmailOfAnotherAccount(email: string, userId: string): Promise<boolean> {
    const { rowCount } = await this.db.query(
      'SELECT 1 FROM users WHERE lower(email) = $1 AND id <> $2 LIMIT 1',
      [email, userId],
    );
    return rowCount === 1;
  }

  async findCredential(email: string): Promise<Credential | null> {
    const { rows } = await this.db.query<User & { passwordHash: string | null }>(
      `SELECT users.id, users.display_name AS "displayName", users.email,
              users.is_moderator AS "isModerator", credential.password_hash AS "passwordHash"
       FROM user_credentials credential
       JOIN users ON users.id = credential.user_id
       WHERE credential.email = $1`,
      [email],
    );
    if (!rows[0]) return null;
    const { passwordHash, ...user } = rows[0];
    return { user, passwordHash };
  }

  async lockUnchangedPassword(userId: string, passwordHash: string): Promise<boolean> {
    const { rowCount } = await this.db.query(
      'SELECT 1 FROM user_credentials WHERE user_id = $1 AND password_hash = $2 FOR SHARE',
      [userId, passwordHash],
    );
    return rowCount === 1;
  }
}
