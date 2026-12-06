import { decideRefresh } from '@missa/domain';
import type { User } from '@missa/domain';
import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Database } from '../database/database';
import type { Queryable } from '../database/database';
import { AccessTokens } from './access-tokens';
import { AttemptLimiter } from './attempt-limiter';
import {
  findCredential,
  insertAccount,
  insertCredential,
  lockUnchangedPassword,
} from './account-store';
import { accountOfGoogle } from './google-accounts';
import { GoogleIdTokens } from './google-id-tokens';
import { Passwords } from './passwords';
import { hashSecret, newSecret } from './secrets';
import {
  findSessionOfSecret,
  insertRefreshToken,
  insertSession,
  lockSessionOfSecret,
  replaceSecret,
  revokeSession,
} from './session-store';

/** `cookie` para a web, que também recebe um token anti-CSRF; `token` para o app. */
export type Transport = 'cookie' | 'token';

export interface Origin {
  readonly transport: Transport;
  /** IP de quem pede, para o limite de tentativas. */
  readonly address: string;
}

export interface SessionSecrets {
  readonly accessToken: string;
  readonly refreshToken: string;
}

export interface OpenedSession extends SessionSecrets {
  readonly user: User;
  readonly csrfToken: string | null;
}

export interface SignUpInput {
  readonly displayName: string;
  readonly email: string;
  readonly password: string;
}

const INVALID_CREDENTIALS = 'invalid_credentials';

@Injectable()
export class Sessions {
  constructor(
    @Inject(Database) private readonly database: Database,
    @Inject(AccessTokens) private readonly accessTokens: AccessTokens,
    @Inject(Passwords) private readonly passwords: Passwords,
    @Inject(AttemptLimiter) private readonly attempts: AttemptLimiter,
    @Inject(GoogleIdTokens) private readonly googleTokens: GoogleIdTokens,
  ) {}

  async signUp(input: SignUpInput, { transport, address }: Origin): Promise<OpenedSession> {
    // Antes do hash da senha, que é o trabalho caro.
    await this.attempts.signUp(address);
    const passwordHash = await this.passwords.hash(input.password);
    return this.database.transaction(async (tx) => {
      const user = await insertAccount(tx, input);
      // A exceção desfaz a conta recém-inserida.
      if (!(await insertCredential(tx, user.id, input.email, passwordHash))) {
        throw new ConflictException('email_in_use');
      }
      return this.open(tx, user, transport);
    });
  }

  async signIn(
    { email, password }: { readonly email: string; readonly password: string },
    { transport, address }: Origin,
  ): Promise<OpenedSession> {
    await this.attempts.signIn(address, email);
    const credential = await findCredential(this.database, email);
    const storedHash = credential?.passwordHash ?? undefined;
    const matched = await this.passwords.matches(password, storedHash);
    if (!credential || !storedHash || !matched) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    await this.attempts.signedIn(address, email);

    return this.database.transaction(async (tx) => {
      const { user } = credential;
      if (!(await lockUnchangedPassword(tx, user.id, storedHash))) {
        throw new UnauthorizedException(INVALID_CREDENTIALS);
      }
      return this.open(tx, user, transport);
    });
  }

  /** Entra com uma credencial do Google; a sessão aberta é a mesma dos outros meios. */
  async signInWithGoogle(idToken: string, { transport, address }: Origin): Promise<OpenedSession> {
    await this.attempts.googleSignIn(address);
    const profile = await this.googleTokens.verify(idToken);
    return this.database.transaction(async (tx) =>
      this.open(tx, await accountOfGoogle(tx, profile), transport),
    );
  }

  /** Troca o segredo de renovação; a decisão é a de `decideRefresh`. */
  async refresh(refreshToken: string): Promise<SessionSecrets> {
    // A revogação por reuso precisa ser gravada: os erros saem depois da transação.
    const outcome = await this.database.transaction((tx) =>
      this.rotate(tx, hashSecret(refreshToken)),
    );
    if (outcome === 'superseded') throw new ConflictException('refresh_superseded');
    if (outcome === 'ended') throw new UnauthorizedException('session_ended');
    return outcome;
  }

  /** A sessão a que um segredo de renovação pertence, mesmo já encerrada. */
  findBySecret(refreshToken: string) {
    return findSessionOfSecret(this.database, hashSecret(refreshToken));
  }

  /** Encerra a sessão do segredo. Um segredo desconhecido não é erro: já não há o que fazer. */
  async signOut(refreshToken: string): Promise<void> {
    const session = await findSessionOfSecret(this.database, hashSecret(refreshToken));
    if (session) await revokeSession(this.database, session.sessionId, 'logout');
  }

  private async rotate(
    tx: Queryable,
    tokenHash: string,
  ): Promise<SessionSecrets | 'superseded' | 'ended'> {
    const presented = await lockSessionOfSecret(tx, tokenHash);
    if (!presented) return 'ended';
    const decision = decideRefresh(presented, presented.now);
    if (decision === 'superseded' || decision === 'ended') return decision;
    if (decision === 'reused') {
      await revokeSession(tx, presented.sessionId, 'reuse');
      return 'ended';
    }
    const successor = newSecret();
    await replaceSecret(tx, presented.sessionId, tokenHash, hashSecret(successor));
    return { accessToken: await this.accessTokens.issue(presented), refreshToken: successor };
  }

  private async open(tx: Queryable, user: User, transport: Transport): Promise<OpenedSession> {
    const csrfToken = transport === 'cookie' ? newSecret() : null;
    const sessionId = await insertSession(tx, user.id, csrfToken && hashSecret(csrfToken));
    const refreshToken = newSecret();
    await insertRefreshToken(tx, sessionId, hashSecret(refreshToken));
    const accessToken = await this.accessTokens.issue({ userId: user.id, sessionId });
    return { user, accessToken, refreshToken, csrfToken };
  }
}
