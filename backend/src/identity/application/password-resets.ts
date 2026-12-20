import { ApplicationError } from '../../kernel/application/errors';
import type { ErrorLog, Transactions } from '../../kernel/application/ports';
import type { AttemptLimiter } from './attempt-limiter';
import { describeDeliveryFailure } from './delivery-failure';
import type {
  Mailer,
  PasswordHasher,
  PasswordResetRepository,
  Secrets,
  SessionRepository,
} from './ports';
import { RESET_VALID_MINUTES } from './session-policy';

const invalidToken = () => new ApplicationError('invalid', 'invalid_reset_token');

export interface PasswordResetsDependencies {
  readonly resets: PasswordResetRepository;
  readonly sessions: SessionRepository;
  readonly passwords: PasswordHasher;
  readonly attempts: AttemptLimiter;
  readonly mailer: Mailer;
  readonly secrets: Secrets;
  readonly transactions: Transactions;
  readonly errors: ErrorLog;
  /** Página web de redefinição, que recebe o token no fragmento. */
  readonly resetUrl: string;
}

export class PasswordResets {
  constructor(private readonly deps: PasswordResetsDependencies) {}

  /** Não diz se a conta existe: procura e envia depois de já ter respondido. */
  async request(email: string, address: string): Promise<void> {
    await this.deps.attempts.passwordReset(address, email);
    // O erro pode conter o endereço ou o link: só o fato e os códigos são registrados.
    void this.deliver(email).catch((error: unknown) =>
      this.deps.errors.error(describeDeliveryFailure('Password reset delivery failed', error)),
    );
  }

  /** Troca a senha e encerra todas as sessões da conta. */
  async confirm(token: string, password: string, address: string): Promise<void> {
    const { resets, sessions, passwords, attempts, secrets, transactions } = this.deps;
    await attempts.confirmPasswordReset(address);
    const tokenHash = secrets.hash(token);
    // Evita o custo do hash da senha para um token que não serve.
    if (!(await resets.isUsable(tokenHash))) throw invalidToken();
    const passwordHash = await passwords.hash(password);

    await transactions.run(async () => {
      const userId = await resets.consume(tokenHash);
      if (!userId) throw invalidToken();
      // A credencial muda antes de encerrar as sessões: um login em andamento espera.
      await resets.updatePassword(userId, passwordHash);
      await resets.discardTokens(userId);
      await sessions.revokeAllOf(userId, 'password-reset');
    });
  }

  private async deliver(email: string): Promise<void> {
    const { resets, mailer, secrets, transactions, resetUrl } = this.deps;
    const token = await transactions.run(async () => {
      const userId = await resets.lockAccountByEmail(email);
      if (!userId) return null;
      await resets.discardTokens(userId);
      const secret = secrets.create();
      await resets.insertToken(userId, secrets.hash(secret));
      return secret;
    });
    if (!token) return;
    // No fragmento, o token não chega a servidores nem vai no `Referer`.
    const link = `${resetUrl}#token=${token}`;
    await mailer.sendPasswordReset({ to: email, link, minutes: RESET_VALID_MINUTES });
  }
}
