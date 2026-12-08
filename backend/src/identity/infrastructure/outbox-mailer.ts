import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Messages } from '@missa/i18n';
import type { Mailer, PasswordResetMessage } from '../application/ports';
import { passwordResetEmail } from './password-reset-email';

/**
 * Adaptador de desenvolvimento e teste: cada mensagem vira um arquivo JSON numa pasta, que
 * contém o link. A configuração o recusa em produção.
 */
export class OutboxMailer implements Mailer {
  constructor(
    private readonly directory: string,
    private readonly messages: Messages,
  ) {}

  async sendPasswordReset(message: PasswordResetMessage): Promise<void> {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    const file = join(this.directory, `${Date.now()}-${randomUUID()}.json`);
    const content = { to: message.to, ...passwordResetEmail(message, this.messages) };
    await writeFile(file, JSON.stringify(content, null, 2), { mode: 0o600 });
  }
}
