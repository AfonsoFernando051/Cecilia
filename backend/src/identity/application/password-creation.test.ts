import type { User } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError, TooManyAttempts } from '../../kernel/application/errors';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { AttemptLimiter, DEFAULT_ATTEMPT_LIMITS } from './attempt-limiter';
import { PasswordCreation } from './password-creation';
import type { GoogleProfile, SignInMethods } from './ports';

const ana: User = {
  id: 'ana',
  displayName: 'Ana',
  email: 'ana@x.test',
  isModerator: false,
  isAdmin: false,
};
const ADDRESS = '203.0.113.7';
const profileOf = (subject: string): GoogleProfile => ({
  subject,
  email: 'ana.google@x.test',
  displayName: 'Ana Google',
});

describe('PasswordCreation (ADR-038)', () => {
  /** O que foi feito, na ordem. */
  let done: string[];
  let methods: SignInMethods;
  /** `sub` do Google → conta vinculada a ele. */
  let links: Map<string, string>;
  /** A credencial ainda não tinha senha na hora de gravar. */
  let stillWithoutPassword: boolean;
  let googleFault: ApplicationError | null;
  let attempts: number;
  let transactions: RecordingTransactions;
  let useCase: PasswordCreation;

  beforeEach(() => {
    done = [];
    methods = { password: false, google: true };
    links = new Map([['google-ana', 'ana']]);
    stillWithoutPassword = true;
    googleFault = null;
    attempts = 0;
    transactions = new RecordingTransactions();
    useCase = new PasswordCreation({
      accounts: {
        signInMethodsOf: () => Promise.resolve(methods),
        findOfGoogleSubject: (subject) => {
          const userId = links.get(subject);
          return Promise.resolve(userId ? { ...ana, id: userId } : null);
        },
        setFirstPassword: (userId, passwordHash) => {
          done.push(`set ${userId} ${passwordHash}`);
          return Promise.resolve(stillWithoutPassword);
        },
      },
      deletions: {
        lockAccount: (userId) => {
          done.push(`lock ${userId}`);
          return Promise.resolve();
        },
      },
      passwords: {
        hash: (password) => Promise.resolve(`hash(${password})`),
        matches: () => Promise.resolve(false),
      },
      attempts: new AttemptLimiter(
        {
          count: (key) => {
            done.push(`count ${key.join(' ')}`);
            attempts += 1;
            return Promise.resolve({ attempts, retryAfterSeconds: 30 });
          },
          forget: () => Promise.resolve(),
          discardOlderThan: () => Promise.resolve(),
        },
        { ...DEFAULT_ATTEMPT_LIMITS, signInByAddress: { attempts: 2, windowSeconds: 60 } },
      ),
      google: {
        verify: (idToken) => {
          if (googleFault) return Promise.reject(googleFault);
          return Promise.resolve(profileOf(idToken));
        },
      },
      transactions,
    });
  });

  const create = (idToken = 'google-ana', password = 'nova-senha-1') =>
    useCase.create(ana, { idToken, password, address: ADDRESS });

  it('gives the account a password once its own Google account confirms it', async () => {
    await create();

    expect(done).toEqual([
      `count signInByAddress ${ADDRESS}`,
      'lock ana',
      'set ana hash(nova-senha-1)',
    ]);
    expect(transactions.committed).toBe(1);
  });

  it('refuses the Google account linked to another account, so a session alone is not enough', async () => {
    links.set('google-bruno', 'bruno');

    expect(await refusalOf(create('google-bruno'))).toEqual({
      kind: 'forbidden',
      code: 'other_google_account',
    });
    expect(done.filter((step) => step.startsWith('set'))).toEqual([]);
  });

  it('refuses a Google account that belongs to no account', async () => {
    expect(await refusalOf(create('google-desconhecida'))).toEqual({
      kind: 'forbidden',
      code: 'other_google_account',
    });
  });

  it('refuses a credential Google does not confirm as 403, because 401 means a lost session', async () => {
    googleFault = new ApplicationError('unauthenticated', 'invalid_google_credential');

    expect(await refusalOf(create())).toEqual({
      kind: 'forbidden',
      code: 'invalid_google_credential',
    });
  });

  it('passes on that Google cannot be reached', async () => {
    googleFault = new ApplicationError('unavailable', 'google_sign_in_unavailable');

    expect(await refusalOf(create())).toEqual({
      kind: 'unavailable',
      code: 'google_sign_in_unavailable',
    });
  });

  it('leaves an existing password alone: changing it is the e-mail recovery', async () => {
    methods = { password: true, google: true };

    expect(await refusalOf(create())).toEqual({ kind: 'conflict', code: 'password_already_set' });
    expect(done).toEqual([`count signInByAddress ${ADDRESS}`]);
  });

  it('refuses when another request saved a password first', async () => {
    stillWithoutPassword = false;

    expect(await refusalOf(create())).toEqual({ kind: 'conflict', code: 'password_already_set' });
    expect(transactions.rolledBack).toBe(1);
  });

  it('counts in the Google sign-in limit of the address', async () => {
    await create();
    await create();

    await expect(create()).rejects.toBeInstanceOf(TooManyAttempts);
  });
});
