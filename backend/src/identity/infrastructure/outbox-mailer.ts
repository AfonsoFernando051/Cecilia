import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Messages } from '@missa/i18n';
import type {
  AccountDeletionNotice,
  Mailer,
  PasswordResetMessage,
  SignupDigestEmail,
} from '../application/ports';
import { accountDeletionEmail } from './account-deletion-email';
import { passwordResetEmail } from './password-reset-email';
import { signupDigestEmail } from './signup-digest-email';

/**
 * Adaptador de desenvolvimento e teste: cada mensagem vira um arquivo JSON numa pasta, que
 * contém o link. A configuração o recusa em produção.
 */
export class OutboxMailer implements Mailer {
  constructor(
    private readonly directory: string,
    private readonly messages: Messages,
    /** O link do resumo de contas novas. */
    private readonly adminUrl: string,
  ) {}

  async sendPasswordReset(message: PasswordResetMessage): Promise<void> {
    await this.write(message.to, passwordResetEmail(message, this.messages));
  }

  async sendAccountDeletionNotice(notice: AccountDeletionNotice): Promise<void> {
    await this.write(notice.to, accountDeletionEmail(notice, this.messages));
  }

  async sendSignupDigest(digest: SignupDigestEmail): Promise<void> {
    await this.write(digest.to, signupDigestEmail(digest, this.adminUrl, this.messages));
  }

  private async write(to: string, email: { subject: string; text: string }): Promise<void> {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    const file = join(this.directory, `${Date.now()}-${randomUUID()}.json`);
    const content = { to, ...email };
    await writeFile(file, JSON.stringify(content, null, 2), { mode: 0o600 });
  }
}
