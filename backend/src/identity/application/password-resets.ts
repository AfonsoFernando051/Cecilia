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

const accountNotFound = () => new ApplicationError('not-found', 'account_not_found');
const deliveryFailed = () => new ApplicationError('unavailable', 'email_delivery_failed');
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

  /**
   * Só termina depois de entregar o link ao servidor de e-mail: quem pede fica sabendo se a conta
   * não existe ou se o envio falhou (decisão do usuário, 22/12/2026). O limite de tentativas vem
   * antes, para a resposta não servir para testar endereços à vontade.
   */
  async request(email: string, address: string): Promise<void> {
    const { attempts, mailer, errors, resetUrl } = this.deps;
    await attempts.passwordReset(address, email);
    const token = await this.issueToken(email);
    // No fragmento, o token não chega a servidores nem vai no `Referer`.
    const link = `${resetUrl}#token=${token}`;
    try {
      await mailer.sendPasswordReset({ to: email, link, minutes: RESET_VALID_MINUTES });
    } catch (error) {
      // O erro pode conter o endereço ou o link: só o fato e os códigos são registrados.
      errors.error(describeDeliveryFailure('Password reset delivery failed', error));
      throw deliveryFailed();
    }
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

  /** O token novo da conta, que invalida os anteriores. */
  private issueToken(email: string): Promise<string> {
    const { resets, secrets, transactions } = this.deps;
    return transactions.run(async () => {
      const userId = await resets.lockAccountByEmail(email);
      if (!userId) throw accountNotFound();
      await resets.discardTokens(userId);
      const secret = secrets.create();
      await resets.insertToken(userId, secrets.hash(secret));
      return secret;
    });
  }
}
