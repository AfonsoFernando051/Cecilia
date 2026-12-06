import { createTransport } from 'nodemailer';
import { Mailer, passwordResetEmail } from './mailer';
import type { PasswordResetMessage } from './mailer';

const TIMEOUT_MS = 10_000;
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

export class SmtpMailer extends Mailer {
  private readonly transport;

  constructor(
    url: string,
    private readonly from: string,
  ) {
    super();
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
      ...passwordResetEmail(message),
    });
  }
}
