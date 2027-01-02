import { REFRESH_REUSE_GRACE_MS } from '@missa/domain';
import type { User } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { AttemptLimiter, DEFAULT_ATTEMPT_LIMITS } from './attempt-limiter';
import type {
  GoogleLinkOutcome,
  SignInMethods,
  AccessTokens,
  AccountRepository,
  ActiveSession,
  Credential,
  GoogleIdentities,
  NewAccount,
  PasswordHasher,
  PresentedSecret,
  RevocationReason,
  Secrets,
  SessionOfSecret,
  SessionRepository,
} from './ports';
import { Sessions } from './sessions';
import type { Origin } from './sessions';

const NOW = new Date('2026-12-06T12:00:00.000Z');
const fromApp: Origin = { transport: 'token', address: '203.0.113.7' };
const fromBrowser: Origin = { transport: 'cookie', address: '203.0.113.7' };

class InMemoryAccounts implements AccountRepository {
  private readonly credentials = new Map<string, { user: User; passwordHash: string | null }>();
  /** Simula uma redefinição de senha entre a conferência e a abertura da sessão. */
  passwordChangedMeanwhile = false;
  onPasswordLock: () => void = () => {};

  insert(account: NewAccount): Promise<User> {
    const user = {
      id: `user-${this.credentials.size + 1}`,
      ...account,
      isModerator: false,
      isAdmin: false,
    };
    return Promise.resolve(user);
  }

  insertCredential(userId: string, email: string, passwordHash: string | null) {
    if (this.credentials.has(email)) return Promise.resolve(false);
    const user = { id: userId, displayName: 'Pessoa', email, isModerator: false, isAdmin: false };
    this.credentials.set(email, { user, passwordHash });
    return Promise.resolve(true);
  }

  /** `sub` do Google → conta vinculada a ele. */
  readonly googleLinks = new Map<string, User>();
  /** Simula uma redefinição de senha que desfaz o vínculo durante a entrada. */
  googleUnlinkedMeanwhile = false;
  onGoogleLinkLock: () => void = () => {};

  findOfGoogleSubject(subject: string): Promise<User | null> {
    return Promise.resolve(this.googleLinks.get(subject) ?? null);
  }

  lockGoogleLink(userId: string, subject: string): Promise<boolean> {
    this.onGoogleLinkLock();
    return Promise.resolve(
      !this.googleUnlinkedMeanwhile && this.googleLinks.get(subject)?.id === userId,
    );
  }

  dropAddedGoogleLink(): Promise<void> {
    return Promise.resolve();
  }

  linkGoogle(): Promise<GoogleLinkOutcome> {
    return Promise.resolve('linked');
  }

  signInMethodsOf(): Promise<SignInMethods> {
    return Promise.resolve({ password: true, google: false });
  }

  insertOfIdentity(): Promise<User | null> {
    return Promise.resolve(null);
  }

  isEmailOfAnotherAccount(): Promise<boolean> {
    return Promise.resolve(false);
  }

  findCredential(email: string): Promise<Credential | null> {
    return Promise.resolve(this.credentials.get(email) ?? null);
  }

  lockUnchangedPassword(userId: string, passwordHash: string): Promise<boolean> {
    this.onPasswordLock();
    const stored = [...this.credentials.values()].find(({ user }) => user.id === userId);
    return Promise.resolve(!this.passwordChangedMeanwhile && stored?.passwordHash === passwordHash);
  }

  setFirstPassword(userId: string, passwordHash: string): Promise<boolean> {
    const entry = [...this.credentials.entries()].find(([, { user }]) => user.id === userId);
    if (!entry || entry[1].passwordHash !== null) return Promise.resolve(false);
    this.credentials.set(entry[0], { ...entry[1], passwordHash });
    return Promise.resolve(true);
  }
}

interface StoredSession {
  readonly userId: string;
  readonly csrfHash: string | null;
}

class InMemorySessions implements SessionRepository {
  readonly opened = new Map<string, StoredSession>();
  readonly replaced: { sessionId: string; tokenHash: string; successorHash: string }[] = [];
  readonly revoked: { sessionId: string; reason: RevocationReason }[] = [];
  private readonly presented = new Map<string, PresentedSecret>();

  /** O segredo que a pessoa vai apresentar e o estado em que ele está. */
  present(tokenHash: string, secret: PresentedSecret) {
    this.presented.set(tokenHash, secret);
  }

  insert(userId: string, csrfHash: string | null): Promise<string> {
    const sessionId = `session-${this.opened.size + 1}`;
    this.opened.set(sessionId, { userId, csrfHash });
    return Promise.resolve(sessionId);
  }

  insertRefreshToken(): Promise<void> {
    return Promise.resolve();
  }

  findActive(): Promise<ActiveSession | null> {
    return Promise.resolve(null);
  }

  lockOfSecret(tokenHash: string): Promise<PresentedSecret | null> {
    return Promise.resolve(this.presented.get(tokenHash) ?? null);
  }

  replaceSecret(sessionId: string, tokenHash: string, successorHash: string): Promise<void> {
    this.replaced.push({ sessionId, tokenHash, successorHash });
    return Promise.resolve();
  }

  revoke(sessionId: string, reason: RevocationReason): Promise<void> {
    this.revoked.push({ sessionId, reason });
    return Promise.resolve();
  }

  revokeAllOf(): Promise<void> {
    return Promise.resolve();
  }

  findOfSecret(): Promise<SessionOfSecret | null> {
    return Promise.resolve(null);
  }
}

const tokens: AccessTokens = {
  issue: ({ sessionId }) => Promise.resolve(`access-of-${sessionId}`),
  verify: () => Promise.resolve(null),
};

const passwords: PasswordHasher = {
  hash: (password) => Promise.resolve(`hashed:${password}`),
  matches: (password, storedHash) => Promise.resolve(storedHash === `hashed:${password}`),
};

class CountingSecrets implements Secrets {
  private created = 0;

  create(): string {
    this.created += 1;
    return `secret-${this.created}`;
  }

  hash(secret: string): string {
    return `hash(${secret})`;
  }
}

const google: GoogleIdentities = {
  verify: (subject) =>
    Promise.resolve({ subject, email: 'ana.google@x.test', displayName: 'Ana Google' }),
};

/** Segredo de renovação que ninguém usou, de uma sessão aberta. */
const unused: PresentedSecret = {
  userId: 'user-1',
  sessionId: 'session-9',
  usedAt: null,
  sessionExpiresAt: new Date(NOW.getTime() + 86_400_000),
  sessionRevokedAt: null,
  now: NOW,
  accountDeleted: false,
};

describe('Sessions', () => {
  let accounts: InMemoryAccounts;
  let sessions: InMemorySessions;
  let transactions: RecordingTransactions;
  let useCase: Sessions;
  let cancelled: string[];
  let erased: boolean;
  let onWelcomeBack: () => void;

  beforeEach(() => {
    accounts = new InMemoryAccounts();
    sessions = new InMemorySessions();
    transactions = new RecordingTransactions();
    cancelled = [];
    erased = false;
    onWelcomeBack = () => {};
    const attempts = new AttemptLimiter(
      {
        count: () => Promise.resolve(null),
        forget: () => Promise.resolve(),
        discardOlderThan: () => Promise.resolve(),
      },
      DEFAULT_ATTEMPT_LIMITS,
    );
    useCase = new Sessions({
      accounts,
      sessions,
      returns: {
        welcomeBack: (userId) => {
          onWelcomeBack();
          cancelled.push(userId);
          return Promise.resolve(!erased);
        },
      },
      tokens,
      passwords,
      attempts,
      google,
      secrets: new CountingSecrets(),
      transactions,
    });
  });

  describe('refresh', () => {
    it('trades an unused secret for a new one and retires the old', async () => {
      sessions.present('hash(old)', unused);

      const renewed = await useCase.refresh('old');

      expect(renewed).toEqual({ accessToken: 'access-of-session-9', refreshToken: 'secret-1' });
      expect(sessions.replaced).toEqual([
        { sessionId: 'session-9', tokenHash: 'hash(old)', successorHash: 'hash(secret-1)' },
      ]);
    });

    it('answers a simultaneous renewal without ending the session', async () => {
      sessions.present('hash(old)', {
        ...unused,
        usedAt: new Date(NOW.getTime() - REFRESH_REUSE_GRACE_MS / 2),
      });

      expect(await refusalOf(useCase.refresh('old'))).toEqual({
        kind: 'conflict',
        code: 'refresh_superseded',
      });
      expect(sessions.revoked).toEqual([]);
    });

    it('ends the session when an old secret comes back, and keeps that decision', async () => {
      sessions.present('hash(old)', {
        ...unused,
        usedAt: new Date(NOW.getTime() - REFRESH_REUSE_GRACE_MS - 1),
      });

      expect(await refusalOf(useCase.refresh('old'))).toEqual({
        kind: 'unauthenticated',
        code: 'session_ended',
      });
      expect(sessions.revoked).toEqual([{ sessionId: 'session-9', reason: 'reuse' }]);
      // A recusa sai depois da transação, para a revogação ser gravada.
      expect(transactions).toMatchObject({ committed: 1, rolledBack: 0 });
    });

    it('refuses a secret it does not know or of a session that ended', async () => {
      sessions.present('hash(revoked)', { ...unused, sessionRevokedAt: NOW });

      for (const secret of ['unknown', 'revoked']) {
        expect(await refusalOf(useCase.refresh(secret))).toEqual({
          kind: 'unauthenticated',
          code: 'session_ended',
        });
      }
    });
  });

  describe('refresh of a deleted account', () => {
    it('says the account was deleted, so the device can erase what it keeps', async () => {
      sessions.present('hash(old)', {
        ...unused,
        sessionRevokedAt: NOW,
        accountDeleted: true,
      });

      expect(await refusalOf(useCase.refresh('old'))).toEqual({
        kind: 'unauthenticated',
        code: 'account_deleted',
      });
    });
  });

  describe('sign in', () => {
    beforeEach(async () => {
      await useCase.signUp({ displayName: 'Ana', email: 'ana@x.test', password: 'pw' }, fromApp);
    });

    it('answers a wrong password exactly like an unknown account', async () => {
      const wrongPassword = useCase.signIn({ email: 'ana@x.test', password: 'nope' }, fromApp);
      const unknownAccount = useCase.signIn({ email: 'bia@x.test', password: 'pw' }, fromApp);

      const invalid = { kind: 'unauthenticated', code: 'invalid_credentials' };
      expect(await refusalOf(wrongPassword)).toEqual(invalid);
      expect(await refusalOf(unknownAccount)).toEqual(invalid);
    });

    it('opens no session when the password changed after it was checked', async () => {
      accounts.passwordChangedMeanwhile = true;

      expect(
        await refusalOf(useCase.signIn({ email: 'ana@x.test', password: 'pw' }, fromApp)),
      ).toEqual({ kind: 'unauthenticated', code: 'invalid_credentials' });
      expect(sessions.opened.size).toBe(1);
    });

    it('gives the browser an anti-CSRF token and keeps only its hash', async () => {
      const opened = await useCase.signIn({ email: 'ana@x.test', password: 'pw' }, fromBrowser);

      expect(opened.csrfToken).not.toBeNull();
      expect(sessions.opened.get('session-2')?.csrfHash).toBe(`hash(${opened.csrfToken})`);
    });

    it('cancels a deletion request of whoever signs in again (ADR-022)', async () => {
      const opened = await useCase.signIn({ email: 'ana@x.test', password: 'pw' }, fromApp);

      expect(cancelled).toEqual([opened.user.id]);
    });

    it('takes the account before the credential, as the erasure does', async () => {
      const order: string[] = [];
      accounts.onPasswordLock = () => order.push('credential');
      onWelcomeBack = () => order.push('account');

      await useCase.signIn({ email: 'ana@x.test', password: 'pw' }, fromApp);

      expect(order).toEqual(['account', 'credential']);
    });

    it('opens no session for an account that was already erased', async () => {
      erased = true;

      expect(
        await refusalOf(useCase.signIn({ email: 'ana@x.test', password: 'pw' }, fromApp)),
      ).toEqual({ kind: 'unauthenticated', code: 'invalid_credentials' });
      expect(sessions.opened.size).toBe(1);
    });

    it('does not cancel anything on a wrong password', async () => {
      await refusalOf(useCase.signIn({ email: 'ana@x.test', password: 'nope' }, fromApp));

      expect(cancelled).toEqual([]);
    });

    it('gives the app no anti-CSRF token', async () => {
      const opened = await useCase.signIn({ email: 'ana@x.test', password: 'pw' }, fromApp);

      expect(opened.csrfToken).toBeNull();
      expect(sessions.opened.get('session-2')?.csrfHash).toBeNull();
    });
  });

  describe('sign in with Google', () => {
    const ana: User = {
      id: 'ana',
      displayName: 'Ana',
      email: 'ana@x.test',
      isModerator: false,
      isAdmin: false,
    };

    beforeEach(() => {
      accounts.googleLinks.set('google-ana', ana);
    });

    it('takes the account before the link, as the erasure does', async () => {
      const order: string[] = [];
      onWelcomeBack = () => order.push('account');
      accounts.onGoogleLinkLock = () => order.push('link');

      const opened = await useCase.signInWithGoogle('google-ana', fromApp);

      expect(opened.user).toEqual(ana);
      expect(order).toEqual(['account', 'link']);
    });

    it('opens no session when a password reset dropped the link meanwhile', async () => {
      accounts.googleUnlinkedMeanwhile = true;

      expect(await refusalOf(useCase.signInWithGoogle('google-ana', fromApp))).toEqual({
        kind: 'unauthenticated',
        code: 'invalid_google_credential',
      });
      expect(sessions.opened.size).toBe(0);
    });
  });

  it('refuses to sign up an email that already has a password and keeps nothing', async () => {
    const ana = { displayName: 'Ana', email: 'ana@x.test', password: 'pw' };
    await useCase.signUp(ana, fromApp);

    expect(await refusalOf(useCase.signUp(ana, fromApp))).toEqual({
      kind: 'conflict',
      code: 'email_in_use',
    });
    expect(transactions.rolledBack).toBe(1);
  });
});
