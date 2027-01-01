import { decideRefresh } from '@missa/domain';
import type { User } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type { AccountDeletions } from './account-deletions';
import type { AttemptLimiter } from './attempt-limiter';
import { accountOfGoogle } from './google-accounts';
import type {
  AccessTokens,
  AccountRepository,
  GoogleIdentities,
  PasswordHasher,
  Secrets,
  SessionOfSecret,
  SessionRepository,
} from './ports';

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

export interface SessionsDependencies {
  readonly accounts: AccountRepository;
  readonly sessions: SessionRepository;
  readonly returns: Pick<AccountDeletions, 'welcomeBack'>;
  readonly tokens: AccessTokens;
  readonly passwords: PasswordHasher;
  readonly attempts: AttemptLimiter;
  readonly google: GoogleIdentities;
  readonly secrets: Secrets;
  readonly transactions: Transactions;
}

export class Sessions {
  constructor(private readonly deps: SessionsDependencies) {}

  async signUp(input: SignUpInput, { transport, address }: Origin): Promise<OpenedSession> {
    const { accounts, passwords, attempts, transactions } = this.deps;
    // Antes do hash da senha, que é o trabalho caro.
    await attempts.signUp(address);
    const passwordHash = await passwords.hash(input.password);
    return transactions.run(async () => {
      const user = await accounts.insert({ displayName: input.displayName, email: input.email });
      // A exceção desfaz a conta recém-inserida.
      if (!(await accounts.insertCredential(user.id, input.email, passwordHash))) {
        throw new ApplicationError('conflict', 'email_in_use');
      }
      return this.open(user, transport);
    });
  }

  async signIn(
    { email, password }: { readonly email: string; readonly password: string },
    { transport, address }: Origin,
  ): Promise<OpenedSession> {
    const { accounts, passwords, attempts, transactions } = this.deps;
    await attempts.signIn(address, email);
    const credential = await accounts.findCredential(email);
    const storedHash = credential?.passwordHash ?? undefined;
    const matched = await passwords.matches(password, storedHash);
    if (!credential || !storedHash || !matched) {
      throw new ApplicationError('unauthenticated', INVALID_CREDENTIALS);
    }
    await attempts.signedIn(address, email);

    return transactions.run(async () => {
      const { user } = credential;
      // Antes da credencial: a ordem das travas é a mesma da eliminação.
      await this.welcomeBack(user.id);
      // Uma recusa aqui desfaz a transação, e com ela o que a volta mudou.
      if (!(await accounts.lockUnchangedPassword(user.id, storedHash))) {
        throw new ApplicationError('unauthenticated', INVALID_CREDENTIALS);
      }
      return this.open(user, transport);
    });
  }

  /** Entra com uma credencial do Google; a sessão aberta é a mesma dos outros meios. */
  async signInWithGoogle(idToken: string, { transport, address }: Origin): Promise<OpenedSession> {
    const { accounts, attempts, google, transactions } = this.deps;
    await attempts.googleSignIn(address);
    const profile = await google.verify(idToken);
    return transactions.run(async () => {
      const user = await accountOfGoogle(accounts, profile);
      await this.welcomeBack(user.id);
      // Uma redefinição de senha pode ter desfeito o vínculo enquanto esta entrada o lia.
      if (!(await accounts.lockGoogleLink(user.id, profile.subject))) {
        throw new ApplicationError('unauthenticated', 'invalid_google_credential');
      }
      return this.open(user, transport);
    });
  }

  /** Troca o segredo de renovação; a decisão é a de `decideRefresh`. */
  async refresh(refreshToken: string): Promise<SessionSecrets> {
    const { secrets, transactions } = this.deps;
    // A revogação por reuso precisa ser gravada: os erros saem depois da transação.
    const outcome = await transactions.run(() => this.rotate(secrets.hash(refreshToken)));
    if (outcome === 'superseded') throw new ApplicationError('conflict', 'refresh_superseded');
    if (outcome === 'ended') throw new ApplicationError('unauthenticated', 'session_ended');
    if (outcome === 'account-deleted') {
      throw new ApplicationError('unauthenticated', 'account_deleted');
    }
    return outcome;
  }

  /** A sessão a que um segredo de renovação pertence, mesmo já encerrada. */
  findBySecret(refreshToken: string): Promise<SessionOfSecret | null> {
    return this.deps.sessions.findOfSecret(this.deps.secrets.hash(refreshToken));
  }

  /** Encerra a sessão do segredo. Um segredo desconhecido não é erro: já não há o que fazer. */
  async signOut(refreshToken: string): Promise<void> {
    const session = await this.findBySecret(refreshToken);
    if (session) await this.deps.sessions.revoke(session.sessionId, 'logout');
  }

  /** Entrar de novo desfaz um pedido de exclusão ainda no prazo (ADR-022). */
  private async welcomeBack(userId: string): Promise<void> {
    if (!(await this.deps.returns.welcomeBack(userId))) {
      throw new ApplicationError('unauthenticated', INVALID_CREDENTIALS);
    }
  }

  private async rotate(
    tokenHash: string,
  ): Promise<SessionSecrets | 'superseded' | 'ended' | 'account-deleted'> {
    const { sessions, tokens, secrets } = this.deps;
    const presented = await sessions.lockOfSecret(tokenHash);
    if (!presented) return 'ended';
    if (presented.accountDeleted) return 'account-deleted';
    const decision = decideRefresh(presented, presented.now);
    if (decision === 'superseded' || decision === 'ended') return decision;
    if (decision === 'reused') {
      await sessions.revoke(presented.sessionId, 'reuse');
      return 'ended';
    }
    const successor = secrets.create();
    await sessions.replaceSecret(presented.sessionId, tokenHash, secrets.hash(successor));
    return { accessToken: await tokens.issue(presented), refreshToken: successor };
  }

  private async open(user: User, transport: Transport): Promise<OpenedSession> {
    const { sessions, tokens, secrets } = this.deps;
    const csrfToken = transport === 'cookie' ? secrets.create() : null;
    const sessionId = await sessions.insert(user.id, csrfToken && secrets.hash(csrfToken));
    const refreshToken = secrets.create();
    await sessions.insertRefreshToken(sessionId, secrets.hash(refreshToken));
    const accessToken = await tokens.issue({ userId: user.id, sessionId });
    return { user, accessToken, refreshToken, csrfToken };
  }
}
