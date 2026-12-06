import type { User } from '@missa/domain';
import { ConflictException } from '@nestjs/common';
import type { Queryable } from '../database/database';
import {
  findAccountOfIdentity,
  insertCredential,
  insertIdentityAccount,
  isEmailOfAnotherAccount,
} from './account-store';
import type { GoogleProfile } from './google-id-tokens';

const GOOGLE_ISSUER = 'https://accounts.google.com';

/**
 * A conta desta pessoa no Google, criada no primeiro acesso (ADR-012). Um e-mail que já é
 * de outra conta nunca é vinculado: a pessoa entra pelo método que ela já usa. Precisa de
 * uma transação, que a recusa desfaz.
 */
export async function accountOfGoogle(tx: Queryable, profile: GoogleProfile): Promise<User> {
  const identity = { issuer: GOOGLE_ISSUER, subject: profile.subject };
  const existing = await findAccountOfIdentity(tx, identity);
  if (existing) return existing;

  const created = await insertIdentityAccount(tx, identity, profile);
  if (!created) {
    // Outro primeiro acesso da mesma conta Google gravou antes.
    const winner = await findAccountOfIdentity(tx, identity);
    if (!winner) throw new Error('Google account could not be loaded');
    return winner;
  }
  // A credencial sem senha reserva o e-mail contra cadastros, também os simultâneos.
  const free =
    !(await isEmailOfAnotherAccount(tx, profile.email, created.id)) &&
    (await insertCredential(tx, created.id, profile.email, null));
  if (!free) throw new ConflictException('email_in_use');
  return created;
}
