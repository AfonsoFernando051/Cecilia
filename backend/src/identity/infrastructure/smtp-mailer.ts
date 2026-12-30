import type { Messages } from '@missa/i18n';
import { createTransport } from 'nodemailer';
import type {
  AccountDeletionNotice,
  Mailer,
  PasswordResetMessage,
  SignupDigestEmail,
} from '../application/ports';
import { accountDeletionEmail } from './account-deletion-email';
import { passwordResetEmail } from './password-reset-email';
import { signupDigestEmail } from './signup-digest-email';

const TIMEOUT_MS = 10_000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export class SmtpMailer implements Mailer {
  private readonly transport;

  constructor(
    url: string,
    private readonly from: string,
    private readonly messages: Messages,
    /** O link do resumo de contas novas. */
    private readonly adminUrl: string,
  ) {
    // Fora da própria máquina, o link de redefinição nunca trafega sem TLS.
    const requireTLS = !LOCAL_HOSTS.includes(new URL(url).hostname);
    // Um servidor que não responde não deve acumular conexões abertas.
    this.transport = createTransport({
      url,
      requireTLS,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  async sendPasswordReset(message: PasswordResetMessage): Promise<void> {
    await this.send(message.to, passwordResetEmail(message, this.messages));
  }

  async sendAccountDeletionNotice(notice: AccountDeletionNotice): Promise<void> {
    await this.send(notice.to, accountDeletionEmail(notice, this.messages));
  }

  async sendSignupDigest(digest: SignupDigestEmail): Promise<void> {
    await this.send(digest.to, signupDigestEmail(digest, this.adminUrl, this.messages));
  }

  private async send(to: string, email: { subject: string; text: string }): Promise<void> {
    await this.transport.sendMail({ from: this.from, to, ...email });
  }
}
