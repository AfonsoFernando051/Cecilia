import { abbreviatedName, signupDigestDay } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import type { SignupDigestMailer, SignupDigestSource } from './ports';

export interface SignupDigestDependencies {
  readonly source: SignupDigestSource;
  readonly mailer: SignupDigestMailer;
  readonly clock: Clock;
}

/**
 * O resumo por e-mail das contas criadas no dia anterior (BR85, ADR-060). Um dia sem cadastros não
 * tem e-mail. O envio é gravado antes e desfeito se falhar, para a próxima rodada tentar de novo.
 */
export class SignupDigest {
  constructor(private readonly deps: SignupDigestDependencies) {}

  async run(): Promise<{ readonly failed: number }> {
    const day = signupDigestDay(this.deps.clock.now());
    if (!day) return { failed: 0 };
    let failed = 0;
    for (const recipient of await this.deps.source.emailRecipients()) {
      if (!(await this.sendTo(recipient, day))) failed += 1;
    }
    return { failed };
  }

  /** `false` só se o servidor de e-mail recusou. */
  private async sendTo(recipient: { userId: string; email: string }, day: string) {
    const { source, mailer } = this.deps;
    const { userId, email: to } = recipient;
    const newcomers = await source.newcomersOn(day, userId);
    if (newcomers.length === 0 || !(await source.claimDigest(userId, day))) return true;
    try {
      await mailer.sendSignupDigest({ to, day, names: newcomers.map(abbreviatedName) });
      return true;
    } catch {
      await source.releaseDigest(userId, day);
      return false;
    }
  }
}
