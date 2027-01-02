import { ApplicationError } from '../../kernel/application/errors';
import type { ErrorLog, Transactions } from '../../kernel/application/ports';
import type { AttemptLimiter } from './attempt-limiter';
import { describeDeliveryFailure } from './delivery-failure';
import { GOOGLE_ISSUER } from './google-accounts';
import type {
  AccountRepository,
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
  readonly accounts: Pick<AccountRepository, 'dropAddedGoogleLink'>;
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
   * Responde sempre igual, exista a conta ou não e tenha o envio falhado ou não, para o pedido
   * não revelar quais endereços têm conta (anti-enumeração; revê a decisão de 22/12/2026). O
   * limite de tentativas continua antes, barrando o uso em massa.
   */
  async request(email: string, address: string): Promise<void> {
    const { attempts, mailer, errors, resetUrl } = this.deps;
    await attempts.passwordReset(address, email);
    const token = await this.issueToken(email);
    // Sem conta no endereço: nada a enviar, e a resposta não deixa isso transparecer.
    if (token === null) return;
    // No fragmento, o token não chega a servidores nem vai no `Referer`.
    const link = `${resetUrl}#token=${token}`;
    try {
      await mailer.sendPasswordReset({ to: email, link, minutes: RESET_VALID_MINUTES });
    } catch (error) {
      // O erro pode conter o endereço ou o link: só o fato e os códigos são registrados.
      // A falha não volta ao solicitante, para a resposta seguir indistinguível.
      errors.error(describeDeliveryFailure('Password reset delivery failed', error));
    }
  }

  /**
   * Troca a senha e encerra todas as sessões da conta, e também o Google acrescentado a ela: quem
   * soube a senha antiga, ou cadastrou o e-mail alheio, poderia ter vinculado o próprio e
   * continuaria entrando (ADR-029).
   */
  async confirm(token: string, password: string, address: string): Promise<void> {
    const { resets, accounts, sessions, passwords, attempts, secrets, transactions } = this.deps;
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
      // Antes das sessões: uma entrada com Google em andamento termina, e a dela também cai.
      await accounts.dropAddedGoogleLink(userId, GOOGLE_ISSUER);
      await sessions.revokeAllOf(userId, 'password-reset');
    });
  }

  /** O token novo da conta, que invalida os anteriores, ou `null` se não há conta no endereço. */
  private issueToken(email: string): Promise<string | null> {
    const { resets, secrets, transactions } = this.deps;
    return transactions.run(async () => {
      const userId = await resets.lockAccountByEmail(email);
      if (!userId) return null;
      await resets.discardTokens(userId);
      const secret = secrets.create();
      await resets.insertToken(userId, secrets.hash(secret));
      return secret;
    });
  }
}
