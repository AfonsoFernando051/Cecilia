import type { User } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { AccountRepository, GoogleProfile } from './ports';

/** O emissor gravado em `users` nas contas que nasceram pelo Google. */
export const GOOGLE_ISSUER = 'https://accounts.google.com';

/**
 * A conta desta pessoa no Google: a que está vinculada a ele ou, no primeiro acesso, uma
 * nova (ADR-012). Um e-mail que já é de outra conta nunca é vinculado por aqui: a pessoa
 * entra pelo método que já usa e vincula o Google pelo Perfil, provando a senha (ADR-029).
 * Precisa de uma transação, que a recusa desfaz.
 */
export async function accountOfGoogle(
  accounts: AccountRepository,
  profile: GoogleProfile,
): Promise<User> {
  const identity = { issuer: GOOGLE_ISSUER, subject: profile.subject };
  const existing = await accounts.findOfGoogleSubject(profile.subject);
  if (existing) return existing;

  const created = await accounts.insertOfIdentity(identity, profile);
  if (!created) {
    // Outro primeiro acesso da mesma conta Google gravou antes.
    const winner = await accounts.findOfGoogleSubject(profile.subject);
    if (!winner) throw new Error('Google account could not be loaded');
    return winner;
  }
  // Outra conta pode ter vinculado este Google entre a consulta e a criação.
  if ((await accounts.linkGoogle(created.id, profile.subject)) !== 'linked') {
    throw new ApplicationError('conflict', 'google_already_linked');
  }
  // A credencial sem senha reserva o e-mail contra cadastros, também os simultâneos.
  const free =
    !(await accounts.isEmailOfAnotherAccount(profile.email, created.id)) &&
    (await accounts.insertCredential(created.id, profile.email, null));
  if (!free) throw new ApplicationError('conflict', 'email_in_use');
  return created;
}
