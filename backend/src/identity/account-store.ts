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
  passwordHash: string,
): Promise<boolean> {
  const { rowCount } = await tx.query(
    `INSERT INTO user_credentials (user_id, email, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING`,
    [userId, email, passwordHash],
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
