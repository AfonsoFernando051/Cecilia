/** Exclusão de conta com pedidos, entradas e eliminação ao mesmo tempo (ADR-022). */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountDeletions } from '../src/identity/application/account-deletions';
import { postJson, signUp } from './auth-fixtures';
import { startHarness, type Harness } from './harness';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

type Account = Awaited<ReturnType<typeof signUp>>;

const askDeletion = (account: Account) =>
  api.request('/me/deletion', account.session.accessToken, {
    method: 'POST',
    body: { password: account.password },
  });
const login = (account: Account) =>
  postJson(api, '/auth/token/login', { email: account.email, password: account.password });
const pause = () => new Promise((resolve) => setTimeout(resolve, 400));

/** Segura uma linha para que a primeira operação pare no meio enquanto a segunda chega. */
async function whileHolding(lockingQuery: string, value: string, work: () => Promise<void>) {
  const holder = await api.database.connect();
  try {
    await holder.query('BEGIN');
    await holder.query(lockingQuery, [value]);
    await work();
  } finally {
    await holder.query('COMMIT');
    holder.release();
  }
}

const pendingDeletions = async (account: Account) =>
  (
    await api.database.query('SELECT 1 FROM account_deletions WHERE user_id = $1', [
      account.session.user.id,
    ])
  ).rowCount;

describe('signing in while the deletion is being asked', () => {
  it('never leaves a live session behind a pending deletion', async () => {
    const account = await signUp(api);
    await api.database.query(
      `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
       VALUES ($1, $2, now() + interval '1 hour')`,
      [randomUUID().replaceAll('-', '').padEnd(64, '0'), account.session.user.id],
    );
    let asking: Promise<Response> | undefined;
    let entering: Promise<Response> | undefined;

    await whileHolding(
      'SELECT 1 FROM password_reset_tokens WHERE user_id = $1 FOR UPDATE',
      account.session.user.id,
      async () => {
        asking = askDeletion(account);
        await pause();
        entering = login(account);
        await pause();
      },
    );

    expect((await asking)?.status).toBe(202);
    const entered = await entering;
    expect(entered?.status).toBe(200);
    // Quem entrou depois do pedido o desfez: não sobra conta marcada com sessão aberta.
    expect(await pendingDeletions(account)).toBe(0);
  });
});

describe('signing in while the account is being erased', () => {
  it('is refused, without failing either side', async () => {
    const account = await signUp(api);
    await askDeletion(account);
    await api.database.query(
      "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
      [account.session.user.id],
    );
    let erasing: Promise<void> | undefined;
    let entering: Promise<Response> | undefined;

    await whileHolding(
      'SELECT 1 FROM user_credentials WHERE user_id = $1 FOR SHARE',
      account.session.user.id,
      async () => {
        erasing = api.get(AccountDeletions).purgeDue();
        await pause();
        entering = login(account);
        await pause();
      },
    );

    await expect(erasing).resolves.toBeUndefined();
    expect((await entering)?.status).toBe(401);
  });
});

describe('asking twice at once', () => {
  it('accepts both and keeps one deletion', async () => {
    const account = await signUp(api);

    const answers = await Promise.all([askDeletion(account), askDeletion(account)]);

    expect(answers.map((answer) => answer.status)).toEqual([202, 202]);
    expect(await pendingDeletions(account)).toBe(1);
  });
});
