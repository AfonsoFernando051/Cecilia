import type { User } from '@missa/domain';
import type { Queryable } from '../database/database';

export const USER_COLUMNS =
  'id, display_name AS "displayName", email, is_moderator AS "isModerator"';

export async function insertAccount(
  tx: Queryable,
  { displayName, email }: { readonly displayName: string; readonly email: string },
): Promise<User> {
  // `auth_issuer` e `auth_subject` distinguem estas contas das do emissor externo antigo.
  const { rows } = await tx.query<User>(
    `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
     VALUES ('local', gen_random_uuid()::text, $1, $2)
     RETURNING ${USER_COLUMNS}`,
    [email, displayName],
  );
  if (!rows[0]) throw new Error('Created account could not be loaded');
  return rows[0];
}

/** `false` quando o e-mail já tem credencial, inclusive por um cadastro simultâneo. */
export async function insertCredential(
  tx: Queryable,
  userId: string,
  email: string,
  /** `null` numa conta que não entra por senha. */
  passwordHash: string | null,
): Promise<boolean> {
  const { rowCount } = await tx.query(
    `INSERT INTO user_credentials (user_id, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING`,
    [userId, email, passwordHash],
  );
  return rowCount === 1;
}

/** Identidade de um emissor externo, como o `sub` do Google. */
export interface ExternalIdentity {
  readonly issuer: string;
  readonly subject: string;
}

export async function findAccountOfIdentity(
  db: Queryable,
  { issuer, subject }: ExternalIdentity,
): Promise<User | null> {
  const { rows } = await db.query<User>(
    `SELECT ${USER_COLUMNS} FROM users WHERE auth_issuer = $1 AND auth_subject = $2`,
    [issuer, subject],
  );
  return rows[0] ?? null;
}

/** `null` quando a identidade já tem conta, inclusive por um acesso simultâneo. */
export async function insertIdentityAccount(
  tx: Queryable,
  { issuer, subject }: ExternalIdentity,
  { displayName, email }: { readonly displayName: string; readonly email: string },
): Promise<User | null> {
  const { rows } = await tx.query<User>(
    `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (auth_issuer, auth_subject) DO NOTHING
     RETURNING ${USER_COLUMNS}`,
    [issuer, subject, email, displayName],
  );
  return rows[0] ?? null;
}

/** Inclui contas antigas sem credencial, que guardam o e-mail como foi recebido. */
export async function isEmailOfAnotherAccount(
  db: Queryable,
  email: string,
  userId: string,
): Promise<boolean> {
  const { rowCount } = await db.query(
    'SELECT 1 FROM users WHERE lower(email) = $1 AND id <> $2 LIMIT 1',
    [email, userId],
  );
  return rowCount === 1;
}

export interface Credential {
  readonly user: User;
  /** `null` numa conta vinculada que ainda não definiu senha. */
  readonly passwordHash: string | null;
}

export async function findCredential(db: Queryable, email: string): Promise<Credential | null> {
  const { rows } = await db.query<User & { passwordHash: string | null }>(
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

/**
 * Segura a credencial até o fim da transação, desde que a senha continue a mesma. Uma
 * redefinição em andamento faz esperar e depois recusar.
 */
export async function lockUnchangedPassword(
  tx: Queryable,
  userId: string,
  passwordHash: string,
): Promise<boolean> {
  const { rowCount } = await tx.query(
    'SELECT 1 FROM user_credentials WHERE user_id = $1 AND password_hash = $2 FOR SHARE',
    [userId, passwordHash],
  );
  return rowCount === 1;
}
