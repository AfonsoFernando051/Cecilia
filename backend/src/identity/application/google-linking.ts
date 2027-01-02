import type { User } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type { AttemptLimiter } from './attempt-limiter';
import { verifyInSession } from './google-credential';
import type {
  AccountDeletionRepository,
  AccountRepository,
  GoogleIdentities,
  PasswordHasher,
  SignInMethods,
} from './ports';

export interface GoogleLinkingDependencies {
  readonly accounts: Pick<
    AccountRepository,
    'linkGoogle' | 'lockUnchangedPassword' | 'signInMethodsOf'
  >;
  readonly deletions: Pick<AccountDeletionRepository, 'lockAccount' | 'passwordHashOf'>;
  readonly passwords: PasswordHasher;
  readonly attempts: AttemptLimiter;
  readonly google: GoogleIdentities;
  readonly transactions: Transactions;
}

export interface GoogleLinkRequest {
  readonly idToken: string;
  readonly password: string;
  /** IP de quem pede, para o limite de tentativas. */
  readonly address: string;
}

/** 403, e não 401: o app trata 401 como sessão encerrada. */
const invalidPassword = () => new ApplicationError('forbidden', 'invalid_password');

/** Vincula uma conta Google a uma conta que já existe (ADR-029). */
export class GoogleLinking {
  constructor(private readonly deps: GoogleLinkingDependencies) {}

  signInMethodsOf(userId: string): Promise<SignInMethods> {
    return this.deps.accounts.signInMethodsOf(userId);
  }

  /**
   * A senha prova que quem tem a sessão é dono da conta: sem ela, uma sessão roubada
   * deixaria um meio de entrada permanente. O token prova a posse da conta Google.
   */
  async link(user: User, { idToken, password, address }: GoogleLinkRequest): Promise<void> {
    const { accounts, deletions, transactions } = this.deps;
    const storedHash = await this.confirmPassword(user, password, address);
    const profile = await verifyInSession(this.deps.google, idToken);
    await transactions.run(async () => {
      // A mesma trava da eliminação: nenhum vínculo nasce numa conta que está sendo apagada.
      await deletions.lockAccount(user.id);
      // Nem sobrevive a uma redefinição de senha feita enquanto o Google era conferido.
      if (!(await accounts.lockUnchangedPassword(user.id, storedHash))) throw invalidPassword();
      const outcome = await accounts.linkGoogle(user.id, profile.subject);
      if (outcome === 'subject-taken')
        throw new ApplicationError('conflict', 'google_already_linked');
      if (outcome === 'account-linked') {
        throw new ApplicationError('conflict', 'google_already_in_account');
      }
    });
  }

  /** Devolve o hash conferido, para a transação saber se a senha ainda é a mesma. */
  private async confirmPassword(user: User, password: string, address: string): Promise<string> {
    const { deletions, passwords, attempts } = this.deps;
    const storedHash = await deletions.passwordHashOf(user.id);
    // Sem senha só há conta criada pelo Google, que já tem o vínculo.
    if (!storedHash) throw new ApplicationError('conflict', 'google_already_in_account');
    await attempts.signIn(address, user.email);
    if (!(await passwords.matches(password, storedHash))) throw invalidPassword();
    await attempts.signedIn(address, user.email);
    return storedHash;
  }
}
