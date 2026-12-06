import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import { Database } from '../database/database';
import { AttemptLimiter } from './attempt-limiter';
import { Mailer } from './mailer';
import {
  consumeResetToken,
  discardResetTokens,
  insertResetToken,
  isUsableResetToken,
  lockAccountByEmail,
  RESET_VALID_MINUTES,
  updatePassword,
} from './password-reset-store';
import { Passwords } from './passwords';
import { hashSecret, newSecret } from './secrets';
import { revokeSessionsOf } from './session-store';

const invalidToken = () => new BadRequestException('invalid_reset_token');

@Injectable()
export class PasswordResets {
  private readonly logger = new Logger(PasswordResets.name);

  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(Passwords) private readonly passwords: Passwords,
    @Inject(AttemptLimiter) private readonly attempts: AttemptLimiter,
    @Inject(Mailer) private readonly mailer: Mailer,
    @Inject(API_CONFIG) private readonly config: ApplicationConfig,
  ) {}

  /** Não diz se a conta existe: procura e envia depois de já ter respondido. */
  async request(email: string, address: string): Promise<void> {
    await this.attempts.passwordReset(address, email);
    // O erro pode conter o endereço ou o link, então só o fato é registrado.
    void this.deliver(email).catch(() => this.logger.error('Password reset delivery failed'));
  }

  /** Troca a senha e encerra todas as sessões da conta. */
  async confirm(token: string, password: string, address: string): Promise<void> {
    await this.attempts.confirmPasswordReset(address);
    const tokenHash = hashSecret(token);
    // Evita o custo do hash da senha para um token que não serve.
    if (!(await isUsableResetToken(this.database, tokenHash))) throw invalidToken();
    const passwordHash = await this.passwords.hash(password);

    await this.database.transaction(async (tx) => {
      const userId = await consumeResetToken(tx, tokenHash);
      if (!userId) throw invalidToken();
      // A credencial muda antes de encerrar as sessões: um login em andamento espera.
      await updatePassword(tx, userId, passwordHash);
      await discardResetTokens(tx, userId);
      await revokeSessionsOf(tx, userId, 'password-reset');
    });
  }

  private async deliver(email: string): Promise<void> {
    const token = await this.database.transaction(async (tx) => {
      const userId = await lockAccountByEmail(tx, email);
      if (!userId) return null;
      await discardResetTokens(tx, userId);
      const secret = newSecret();
      await insertResetToken(tx, userId, hashSecret(secret));
      return secret;
    });
    if (!token) return;
    // No fragmento, o token não chega a servidores nem vai no `Referer`.
    const link = `${this.config.passwordResetUrl}#token=${token}`;
    await this.mailer.sendPasswordReset({ to: email, link, minutes: RESET_VALID_MINUTES });
  }
}
