import type { User } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { AccountRepository, GoogleProfile } from './ports';

const GOOGLE_ISSUER = 'https://accounts.google.com';

/**
 * A conta desta pessoa no Google, criada no primeiro acesso (ADR-012). Um e-mail que já é
 * de outra conta nunca é vinculado: a pessoa entra pelo método que ela já usa. Precisa de
 * uma transação, que a recusa desfaz.
 */
export async function accountOfGoogle(
  accounts: AccountRepository,
  profile: GoogleProfile,
): Promise<User> {
  const identity = { issuer: GOOGLE_ISSUER, subject: profile.subject };
  const existing = await accounts.findOfIdentity(identity);
  if (existing) return existing;

  const created = await accounts.insertOfIdentity(identity, profile);
  if (!created) {
    // Outro primeiro acesso da mesma conta Google gravou antes.
    const winner = await accounts.findOfIdentity(identity);
    if (!winner) throw new Error('Google account could not be loaded');
    return winner;
  }
  // A credencial sem senha reserva o e-mail contra cadastros, também os simultâneos.
  const free =
    !(await accounts.isEmailOfAnotherAccount(profile.email, created.id)) &&
    (await accounts.insertCredential(created.id, profile.email, null));
  if (!free) throw new ApplicationError('conflict', 'email_in_use');
  return created;
}
