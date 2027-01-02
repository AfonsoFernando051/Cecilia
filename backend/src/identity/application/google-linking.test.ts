import type { User } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { AttemptLimiter, DEFAULT_ATTEMPT_LIMITS } from './attempt-limiter';
import { GoogleLinking } from './google-linking';

const ana: User = {
  id: 'ana',
  displayName: 'Ana',
  email: 'ana@x.test',
  isModerator: false,
  isAdmin: false,
};

describe('GoogleLinking (ADR-029)', () => {
  /** O que foi feito no banco, na ordem. */
  let done: string[];
  /** Uma redefinição de senha terminou entre a conferência e o vínculo. */
  let passwordChangedMeanwhile: boolean;
  let transactions: RecordingTransactions;
  let useCase: GoogleLinking;

  beforeEach(() => {
    done = [];
    passwordChangedMeanwhile = false;
    transactions = new RecordingTransactions();
    useCase = new GoogleLinking({
      accounts: {
        signInMethodsOf: () => Promise.resolve({ password: true, google: false }),
        lockUnchangedPassword: (userId, passwordHash) => {
          done.push(`credential ${userId} ${passwordHash}`);
          return Promise.resolve(!passwordChangedMeanwhile);
        },
        linkGoogle: (userId, subject) => {
          done.push(`link ${userId} ${subject}`);
          return Promise.resolve('linked');
        },
      },
      deletions: {
        lockAccount: (userId) => {
          done.push(`account ${userId}`);
          return Promise.resolve();
        },
        passwordHashOf: () => Promise.resolve('hash(pw)'),
      },
      passwords: {
        hash: (password) => Promise.resolve(`hash(${password})`),
        matches: (password, storedHash) => Promise.resolve(storedHash === `hash(${password})`),
      },
      attempts: new AttemptLimiter(
        {
          count: () => Promise.resolve(null),
          forget: () => Promise.resolve(),
          discardOlderThan: () => Promise.resolve(),
        },
        DEFAULT_ATTEMPT_LIMITS,
      ),
      google: {
        verify: (subject) =>
          Promise.resolve({ subject, email: 'ana.google@x.test', displayName: 'Ana Google' }),
      },
      transactions,
    });
  });

  const link = () =>
    useCase.link(ana, { idToken: 'google-ana', password: 'pw', address: '203.0.113.7' });

  it('holds the account and then the credential before linking, as the erasure does', async () => {
    await link();

    expect(done).toEqual(['account ana', 'credential ana hash(pw)', 'link ana google-ana']);
  });

  it('links nothing when the password changed after it was checked', async () => {
    passwordChangedMeanwhile = true;

    expect(await refusalOf(link())).toEqual({ kind: 'forbidden', code: 'invalid_password' });
    expect(done).not.toContain('link ana google-ana');
    expect(transactions.rolledBack).toBe(1);
  });
});
