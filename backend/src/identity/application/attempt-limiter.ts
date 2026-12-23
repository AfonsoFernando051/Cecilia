import { TooManyAttempts } from '../../kernel/application/errors';
import { clientNetwork } from './client-network';
import type { AttemptCounter } from './ports';

export interface AttemptRule {
  readonly attempts: number;
  readonly windowSeconds: number;
}

/** Limites das rotas de autenticação. */
export interface AttemptLimits {
  readonly signInByAddress: AttemptRule;
  readonly signInByAccountAndAddress: AttemptRule;
  readonly signInByAccount: AttemptRule;
  readonly signUpByAddress: AttemptRule;
  readonly resetByAddress: AttemptRule;
  readonly resetByEmail: AttemptRule;
  readonly confirmResetByAddress: AttemptRule;
  readonly deletionNoticeByEmail: AttemptRule;
}

const MINUTES = 60;
const quarterHour = 15 * MINUTES;
const hour = 60 * MINUTES;

export const DEFAULT_ATTEMPT_LIMITS: AttemptLimits = {
  signInByAddress: { attempts: 100, windowSeconds: quarterHour },
  // O limite por conta e endereço vem antes do geral, para um só endereço não conseguir
  // bloquear a conta de outra pessoa.
  signInByAccountAndAddress: { attempts: 5, windowSeconds: quarterHour },
  signInByAccount: { attempts: 50, windowSeconds: quarterHour },
  signUpByAddress: { attempts: 20, windowSeconds: hour },
  resetByAddress: { attempts: 20, windowSeconds: hour },
  resetByEmail: { attempts: 3, windowSeconds: hour },
  confirmResetByAddress: { attempts: 20, windowSeconds: quarterHour },
  // O cadastro não confirma o endereço: sem limite, pedir e desistir encheria a caixa alheia.
  deletionNoticeByEmail: { attempts: 3, windowSeconds: hour },
};

/** Quantas tentativas cada rota de autenticação aceita por janela (ADR-009). */
export class AttemptLimiter {
  constructor(
    private readonly counter: AttemptCounter,
    private readonly limits: AttemptLimits,
  ) {}

  async signIn(address: string, email: string): Promise<void> {
    await this.consume('signInByAddress', clientNetwork(address));
    await this.consume('signInByAccountAndAddress', email, clientNetwork(address));
    await this.consume('signInByAccount', email);
  }

  /** Quem acertou a senha recomeça a contagem naquele endereço. */
  signedIn(address: string, email: string): Promise<void> {
    return this.counter.forget(['signInByAccountAndAddress', email, clientNetwork(address)]);
  }

  /** Conta no mesmo limite por endereço do login por senha. */
  googleSignIn(address: string): Promise<void> {
    return this.consume('signInByAddress', clientNetwork(address));
  }

  signUp(address: string): Promise<void> {
    return this.consume('signUpByAddress', clientNetwork(address));
  }

  async passwordReset(address: string, email: string): Promise<void> {
    await this.consume('resetByAddress', clientNetwork(address));
    await this.consume('resetByEmail', email);
  }

  confirmPasswordReset(address: string): Promise<void> {
    return this.consume('confirmResetByAddress', clientNetwork(address));
  }

  /** `false` quando o endereço já recebeu avisos demais; o pedido em si continua valendo. */
  async allowsDeletionNotice(email: string): Promise<boolean> {
    try {
      await this.consume('deletionNoticeByEmail', email);
      return true;
    } catch (failure) {
      if (failure instanceof TooManyAttempts) return false;
      throw failure;
    }
  }

  /** As chaves derivam de e-mails e endereços: passada a maior janela, não há por que ficarem. */
  discardExpired(): Promise<void> {
    const windows = Object.values(this.limits).map((rule: AttemptRule) => rule.windowSeconds);
    return this.counter.discardOlderThan(Math.max(...windows));
  }

  private async consume(name: keyof AttemptLimits, ...key: string[]): Promise<void> {
    const { attempts, windowSeconds } = this.limits[name];
    const current = await this.counter.count([name, ...key], windowSeconds);
    if (current && current.attempts > attempts) {
      throw new TooManyAttempts(Math.max(current.retryAfterSeconds, 1));
    }
  }
}
