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
} from './ports';

export interface PasswordCreationDependencies {
  readonly accounts: Pick<
    AccountRepository,
    'signInMethodsOf' | 'findOfGoogleSubject' | 'setFirstPassword'
  >;
  readonly deletions: Pick<AccountDeletionRepository, 'lockAccount'>;
  readonly passwords: PasswordHasher;
  readonly attempts: AttemptLimiter;
  readonly google: GoogleIdentities;
  readonly transactions: Transactions;
}

export interface PasswordCreationRequest {
  readonly idToken: string;
  /** Já validada pelas regras do cadastro. */
  readonly password: string;
  /** IP de quem pede, para o limite de tentativas. */
  readonly address: string;
}

const passwordAlreadySet = () => new ApplicationError('conflict', 'password_already_set');

/**
 * A primeira senha de uma conta que só entra pelo Google, para entrar também com o e-mail
 * dela (ADR-038). Trocar uma senha que já existe continua sendo pela recuperação por e-mail.
 */
export class PasswordCreation {
  constructor(private readonly deps: PasswordCreationDependencies) {}

  /**
   * A conta Google vinculada prova que quem tem a sessão é dono da conta: sem ela, uma sessão
   * roubada deixaria um meio de entrada permanente.
   */
  async create(user: User, { idToken, password, address }: PasswordCreationRequest) {
    const { accounts, deletions, passwords, attempts, google, transactions } = this.deps;
    await attempts.googleSignIn(address);
    if ((await accounts.signInMethodsOf(user.id)).password) throw passwordAlreadySet();

    const { subject } = await verifyInSession(google, idToken);
    const owner = await accounts.findOfGoogleSubject(subject);
    if (owner?.id !== user.id) throw new ApplicationError('forbidden', 'other_google_account');

    const passwordHash = await passwords.hash(password);
    await transactions.run(async () => {
      // A mesma trava da eliminação: nenhuma senha nasce numa conta que está sendo apagada.
      await deletions.lockAccount(user.id);
      // Só grava sobre a falta de senha: de dois pedidos simultâneos, um é recusado.
      if (!(await accounts.setFirstPassword(user.id, passwordHash))) throw passwordAlreadySet();
    });
  }
}
