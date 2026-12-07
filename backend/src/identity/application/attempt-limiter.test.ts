import { describe, expect, it } from 'vitest';
import { TooManyAttempts } from '../../kernel/application/errors';
import { AttemptLimiter, DEFAULT_ATTEMPT_LIMITS } from './attempt-limiter';
import type { AttemptLimits } from './attempt-limiter';
import type { AttemptCount, AttemptCounter } from './ports';

/** Conta em memória, numa janela que não passa durante o teste. */
class InMemoryCounter implements AttemptCounter {
  readonly counted: string[][] = [];
  retryAfterSeconds = 30;
  private readonly attempts = new Map<string, number>();

  discardOlderThan(): Promise<void> {
    return Promise.resolve();
  }

  count(key: readonly string[]): Promise<AttemptCount> {
    this.counted.push([...key]);
    const id = JSON.stringify(key);
    const attempts = (this.attempts.get(id) ?? 0) + 1;
    this.attempts.set(id, attempts);
    return Promise.resolve({ attempts, retryAfterSeconds: this.retryAfterSeconds });
  }

  forget(key: readonly string[]): Promise<void> {
    this.attempts.delete(JSON.stringify(key));
    return Promise.resolve();
  }
}

const ADDRESS = '203.0.113.7';
const EMAIL = 'ana@example.test';

const limiterWith = (counter: AttemptCounter, overrides: Partial<AttemptLimits>) =>
  new AttemptLimiter(counter, { ...DEFAULT_ATTEMPT_LIMITS, ...overrides });

const once = { attempts: 1, windowSeconds: 60 };

describe('AttemptLimiter', () => {
  it('accepts attempts up to the limit and refuses the next with the time to wait', async () => {
    const limiter = limiterWith(new InMemoryCounter(), {
      signUpByAddress: { attempts: 2, windowSeconds: 60 },
    });

    await limiter.signUp(ADDRESS);
    await limiter.signUp(ADDRESS);
    const refused = limiter.signUp(ADDRESS);

    await expect(refused).rejects.toBeInstanceOf(TooManyAttempts);
    await expect(refused).rejects.toMatchObject({ retryAfterSeconds: 30 });
  });

  it('never asks to wait less than one second', async () => {
    const counter = new InMemoryCounter();
    counter.retryAfterSeconds = 0;
    const limiter = limiterWith(counter, { signUpByAddress: once });

    await limiter.signUp(ADDRESS);

    await expect(limiter.signUp(ADDRESS)).rejects.toMatchObject({ retryAfterSeconds: 1 });
  });

  it('stops at the account and address limit before counting against the whole account', async () => {
    const counter = new InMemoryCounter();
    const limiter = limiterWith(counter, { signInByAccountAndAddress: once });

    await limiter.signIn(ADDRESS, EMAIL);
    await expect(limiter.signIn(ADDRESS, EMAIL)).rejects.toBeInstanceOf(TooManyAttempts);

    // Um só endereço não consome o limite geral da conta de outra pessoa.
    const accountWide = counter.counted.filter(([rule]) => rule === 'signInByAccount');
    expect(accountWide).toEqual([['signInByAccount', EMAIL]]);
  });

  it('restarts the count for an account and address after a successful sign-in', async () => {
    const limiter = limiterWith(new InMemoryCounter(), { signInByAccountAndAddress: once });

    await limiter.signIn(ADDRESS, EMAIL);
    await limiter.signedIn(ADDRESS, EMAIL);

    await expect(limiter.signIn(ADDRESS, EMAIL)).resolves.toBeUndefined();
  });

  it('counts Google sign-ins in the same address limit as passwords', async () => {
    const limiter = limiterWith(new InMemoryCounter(), { signInByAddress: once });

    await limiter.signIn(ADDRESS, EMAIL);

    await expect(limiter.googleSignIn(ADDRESS)).rejects.toBeInstanceOf(TooManyAttempts);
  });
});
