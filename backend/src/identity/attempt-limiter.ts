import { Catch, HttpException, Inject, Injectable } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { ServerResponse } from 'node:http';
import { API_CONFIG } from '../config';
import type { ApplicationConfig, AttemptLimits, AttemptRule } from '../config';
import { Database } from '../database/database';
import { hashSecret } from './secrets';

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
};

export class TooManyAttempts extends HttpException {
  constructor(readonly retryAfterSeconds: number) {
    super({ statusCode: 429, message: 'too_many_attempts' }, 429);
  }
}

@Catch(TooManyAttempts)
export class RetryAfterFilter implements ExceptionFilter<TooManyAttempts> {
  catch(exception: TooManyAttempts, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<ServerResponse>();
    response.statusCode = exception.getStatus();
    response.setHeader('Retry-After', String(exception.retryAfterSeconds));
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(exception.getResponse()));
  }
}

/** Contadores por janela no PostgreSQL: valem após reiniciar e entre instâncias. */
@Injectable()
export class AttemptLimiter {
  private readonly limits: AttemptLimits;

  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(API_CONFIG) config: ApplicationConfig,
  ) {
    this.limits = config.attemptLimits ?? DEFAULT_ATTEMPT_LIMITS;
  }

  async signIn(address: string, email: string): Promise<void> {
    await this.consume('signInByAddress', address);
    await this.consume('signInByAccountAndAddress', email, address);
    await this.consume('signInByAccount', email);
  }

  /** Quem acertou a senha recomeça a contagem naquele endereço. */
  async signedIn(address: string, email: string): Promise<void> {
    await this.database.query('DELETE FROM auth_attempts WHERE bucket = $1', [
      bucketOf('signInByAccountAndAddress', [email, address]),
    ]);
  }

  /** Conta no mesmo limite por endereço do login por senha. */
  googleSignIn(address: string): Promise<void> {
    return this.consume('signInByAddress', address);
  }

  signUp(address: string): Promise<void> {
    return this.consume('signUpByAddress', address);
  }

  async passwordReset(address: string, email: string): Promise<void> {
    await this.consume('resetByAddress', address);
    await this.consume('resetByEmail', email);
  }

  confirmPasswordReset(address: string): Promise<void> {
    return this.consume('confirmResetByAddress', address);
  }

  private async consume(name: keyof AttemptLimits, ...key: string[]): Promise<void> {
    const { attempts, windowSeconds }: AttemptRule = this.limits[name];
    const { rows } = await this.database.query<{ count: number; retryAfter: number }>(
      `INSERT INTO auth_attempts AS current (bucket, window_started_at, attempts)
       VALUES ($1, now(), 1)
       ON CONFLICT (bucket) DO UPDATE SET
         attempts = CASE WHEN current.window_started_at <= now() - make_interval(secs => $2)
                    THEN 1 ELSE current.attempts + 1 END,
         window_started_at = CASE
                    WHEN current.window_started_at <= now() - make_interval(secs => $2)
                    THEN now() ELSE current.window_started_at END
       RETURNING attempts AS count,
         ceil(extract(epoch FROM window_started_at + make_interval(secs => $2) - now()))::int
           AS "retryAfter"`,
      [bucketOf(name, key), windowSeconds],
    );
    const [current] = rows;
    if (current && current.count > attempts) {
      throw new TooManyAttempts(Math.max(current.retryAfter, 1));
    }
  }
}

/** A chave é um hash: a tabela não guarda e-mails nem endereços. */
const bucketOf = (name: keyof AttemptLimits, key: readonly string[]) =>
  hashSecret(JSON.stringify([name, ...key]));
