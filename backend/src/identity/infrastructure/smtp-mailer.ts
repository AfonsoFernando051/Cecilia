import type { Messages } from '@missa/i18n';
import { createTransport } from 'nodemailer';
import type { Mailer, PasswordResetMessage } from '../application/ports';
import { passwordResetEmail } from './password-reset-email';

const TIMEOUT_MS = 10_000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export class SmtpMailer implements Mailer {
  private readonly transport;

  constructor(
    url: string,
    private readonly from: string,
    private readonly messages: Messages,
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
    await this.transport.sendMail({
      from: this.from,
      to: message.to,
      ...passwordResetEmail(message, this.messages),
    });
  }
}
