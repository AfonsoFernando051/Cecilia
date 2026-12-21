/** Exclusão de conta (DEM-020, ADR-022): pedido, desfazer, eliminação e aviso aos aparelhos. */
import { readFileSync } from 'node:fs';
import { setlistFixtures } from './setlist-fixtures';
import { Database } from '../src/database/database';
import { ACCOUNT_DELETION_GRACE_DAYS } from '@missa/domain';
import type { MinistryDetail } from '@missa/api-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountDeletions } from '../src/identity/application/account-deletions';
import { postJson, signUp, type TokenSession } from './auth-fixtures';
import { enterWithGoogle, googleEmail, startGoogle } from './google-fixtures';
import { randomUUID } from 'node:crypto';
import { startHarness, type Harness } from './harness';
import { waitForMail } from './mailbox';
import { errorMessage, roleNamed, type IssuedInvitation } from './ministry-fixtures';

let api: Harness;
let google: Awaited<ReturnType<typeof startGoogle>>;

beforeAll(async () => {
  google = await startGoogle();
  api = await startHarness({ google: google.settings });
}, 30_000);

afterAll(async () => {
  await api?.stop();
  await google?.stop();
});

const DAY_MS = 24 * 60 * 60 * 1000;

const askDeletion = (accessToken: string, password?: string) =>
  api.request('/me/deletion', accessToken, {
    method: 'POST',
    body: password === undefined ? {} : { password },
  });
const refresh = (refreshToken: string) => postJson(api, '/auth/token/refresh', { refreshToken });
const login = (email: string, password: string) =>
  postJson(api, '/auth/token/login', { email, password });
const meStatus = async (accessToken: string) => (await api.request('/me', accessToken)).status;
const purge = () => api.get(AccountDeletions).purgeDue();

/** Faz vencer o prazo do pedido, como se os dias tivessem passado. */
const expireGrace = (userId: string) =>
  api.database.query(
    "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
    [userId],
  );

type Account = Awaited<ReturnType<typeof signUp>>;

async function createMinistry(owner: Account): Promise<string> {
  const response = await api.request('/ministries', owner.session.accessToken, {
    body: { name: 'Coro de teste' },
  });
  return ((await response.json()) as { id: string }).id;
}

async function detail(viewer: Account, ministryId: string): Promise<MinistryDetail> {
  const response = await api.request(`/ministries/${ministryId}`, viewer.session.accessToken);
  expect(response.status).toBe(200);
  return (await response.json()) as MinistryDetail;
}

/** Um ministério com quem o criou e mais uma pessoa, no papel indicado. */
async function ministryOfTwo(roleName: 'Coordenação' | 'Músicos') {
  const admin = await signUp(api);
  const guest = await signUp(api);
  const ministryId = await createMinistry(admin);
  const roleId = roleNamed(await detail(admin, ministryId), roleName);
  const issued = (await (
    await api.request(`/ministries/${ministryId}/invitations`, admin.session.accessToken, {
      body: { roleId },
    })
  ).json()) as IssuedInvitation;
  const accepted = await api.request('/invitations/accept', guest.session.accessToken, {
    body: { code: issued.code },
  });
  expect(accepted.status).toBe(200);
  return { admin, guest, ministryId };
}

const memberOf = async (viewer: Account, ministryId: string, account: Account) =>
  (await detail(viewer, ministryId)).members.find(
    (member) => member.userId === account.session.user.id,
  );

describe('asking to delete the account', () => {
  it('needs a signed-in account', async () => {
    expect((await postJson(api, '/me/deletion', {})).status).toBe(401);
  });

  it.each([undefined, 'senha-errada-bem-longa'])(
    'refuses with the password %s and keeps everything as it was',
    async (password) => {
      const account = await signUp(api);

      const response = await askDeletion(account.session.accessToken, password);

      expect(response.status).toBe(403);
      expect(await errorMessage(response)).toBe('invalid_password');
      expect(await meStatus(account.session.accessToken)).toBe(200);
    },
  );

  it('schedules the deletion for the end of the grace period and ends every session', async () => {
    const account = await signUp(api);
    const otherDevice = (await (
      await login(account.email, account.password)
    ).json()) as TokenSession;
    const before = Date.now();

    const response = await askDeletion(account.session.accessToken, account.password);

    expect(response.status).toBe(202);
    const { purgeAfter } = (await response.json()) as { purgeAfter: string };
    const days = (new Date(purgeAfter).getTime() - before) / DAY_MS;
    expect(days).toBeGreaterThan(ACCOUNT_DELETION_GRACE_DAYS - 0.1);
    expect(days).toBeLessThan(ACCOUNT_DELETION_GRACE_DAYS + 0.1);
    expect(await meStatus(account.session.accessToken)).toBe(401);
    expect(await meStatus(otherDevice.accessToken)).toBe(401);
  });

  it('writes to the account about the request and how to undo it', async () => {
    const account = await signUp(api);

    await askDeletion(account.session.accessToken, account.password);

    const [mail] = await waitForMail(api, account.email);
    expect(mail?.subject).toBe('Pedido de exclusão da sua conta Cecília');
    expect(mail?.text).toContain(`${ACCOUNT_DELETION_GRACE_DAYS} dias`);
  });

  it('tells each device that held a session that the account was deleted', async () => {
    const account = await signUp(api);
    await askDeletion(account.session.accessToken, account.password);

    const response = await refresh(account.session.refreshToken);

    expect(response.status).toBe(401);
    expect(await errorMessage(response)).toBe('account_deleted');
  });

  it('takes the person out of their ministries right away', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Músicos');

    await askDeletion(guest.session.accessToken, guest.password);

    expect((await memberOf(admin, ministryId, guest))?.status).toBe('revoked');
  });

  it('refuses the only administrator of a ministry where other people stay (BR02)', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Músicos');

    const response = await askDeletion(admin.session.accessToken, admin.password);

    expect(response.status).toBe(409);
    expect(await errorMessage(response)).toBe('last_administrator');
    expect(await meStatus(admin.session.accessToken)).toBe(200);
    expect((await memberOf(guest, ministryId, admin))?.status).toBe('active');
  });

  it('lets an administrator go when another one stays', async () => {
    const { admin } = await ministryOfTwo('Coordenação');

    expect((await askDeletion(admin.session.accessToken, admin.password)).status).toBe(202);
  });

  it('lets the only member of a ministry go', async () => {
    const account = await signUp(api);
    await createMinistry(account);

    expect((await askDeletion(account.session.accessToken, account.password)).status).toBe(202);
  });
});

describe('signing in again within the grace period', () => {
  it('cancels the request and gives the ministries back', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Músicos');
    await askDeletion(guest.session.accessToken, guest.password);

    const response = await login(guest.email, guest.password);

    expect(response.status).toBe(200);
    expect((await memberOf(admin, ministryId, guest))?.status).toBe('active');
    await expireGrace(guest.session.user.id);
    await purge();
    expect((await login(guest.email, guest.password)).status).toBe(200);
    // O aparelho antigo só precisa entrar de novo: a conta não foi excluída.
    const old = await refresh(guest.session.refreshToken);
    expect(await errorMessage(old)).toBe('session_ended');
  });

  it('does not bring back who had left the ministry before the request', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Músicos');
    const member = await memberOf(admin, ministryId, guest);
    await api.request(
      `/ministries/${ministryId}/members/${member?.id}`,
      admin.session.accessToken,
      {
        method: 'PATCH',
        body: { status: 'revoked' },
      },
    );
    await askDeletion(guest.session.accessToken, guest.password);

    await login(guest.email, guest.password);

    expect((await memberOf(admin, ministryId, guest))?.status).toBe('revoked');
  });

  it('does not cancel with a wrong password', async () => {
    const account = await signUp(api);
    await askDeletion(account.session.accessToken, account.password);

    expect((await login(account.email, 'senha-errada-bem-longa')).status).toBe(401);

    expect(await errorMessage(await refresh(account.session.refreshToken))).toBe('account_deleted');
  });
});

describe('platform administrators (BR24)', () => {
  const administrators = async () => {
    await api.database.query('UPDATE users SET is_admin = false');
    const accounts = [await signUp(api), await signUp(api)] as const;
    await api.database.query('UPDATE users SET is_admin = true WHERE id = ANY($1)', [
      accounts.map((account) => account.session.user.id),
    ]);
    return accounts;
  };
  const ask = (account: Account) => askDeletion(account.session.accessToken, account.password);

  it('keeps the last one', async () => {
    const [first, second] = await administrators();

    expect((await ask(first)).status).toBe(202);
    const refused = await ask(second);

    expect(refused.status).toBe(409);
    expect(await errorMessage(refused)).toBe('last_platform_administrator');
    expect(await meStatus(second.session.accessToken)).toBe(200);
  });

  it('keeps one when both ask at the same time', async () => {
    for (let round = 0; round < 5; round += 1) {
      const accounts = await administrators();

      const responses = await Promise.all(accounts.map(ask));

      expect(responses.map((response) => response.status).sort()).toEqual([202, 409]);
    }
  });
});

describe('after the grace period', () => {
  it('does nothing before the date', async () => {
    const account = await signUp(api);
    await askDeletion(account.session.accessToken, account.password);

    await purge();

    expect((await login(account.email, account.password)).status).toBe(200);
  });

  it('erases the personal data and keeps what belongs to the ministry without a name', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Músicos');
    await api.database.query('UPDATE users SET is_admin = true WHERE id = $1', [
      guest.session.user.id,
    ]);
    await askDeletion(guest.session.accessToken, guest.password);
    await expireGrace(guest.session.user.id);

    await purge();
    await purge();

    const refused = await login(guest.email, guest.password);
    expect(refused.status).toBe(401);
    const { rows } = await api.database.query(
      'SELECT display_name, email, auth_subject, is_moderator, is_admin FROM users WHERE id = $1',
      [guest.session.user.id],
    );
    expect(rows).toEqual([
      {
        display_name: 'Conta excluída',
        email: '',
        auth_subject: guest.session.user.id,
        is_moderator: false,
        is_admin: false,
      },
    ]);
    const credentials = await api.database.query(
      'SELECT 1 FROM user_credentials WHERE user_id = $1',
      [guest.session.user.id],
    );
    expect(credentials.rowCount).toBe(0);
    expect(await memberOf(admin, ministryId, guest)).toMatchObject({
      displayName: 'Conta excluída',
      status: 'revoked',
    });
    expect(await errorMessage(await refresh(guest.session.refreshToken))).toBe('account_deleted');
  });

  it('leaves no active membership, even one gained while the request was being made', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Músicos');
    await askDeletion(guest.session.accessToken, guest.password);
    // Um convite aceito em outro aparelho no mesmo instante escaparia da suspensão.
    await api.database.query("UPDATE ministry_members SET status = 'active' WHERE user_id = $1", [
      guest.session.user.id,
    ]);
    await expireGrace(guest.session.user.id);

    await purge();

    expect((await memberOf(admin, ministryId, guest))?.status).toBe('revoked');
  });

  it('frees the e-mail for a new account', async () => {
    const account = await signUp(api);
    await askDeletion(account.session.accessToken, account.password);
    await expireGrace(account.session.user.id);
    await purge();

    const response = await postJson(api, '/auth/token/signup', {
      displayName: 'Outra pessoa',
      email: account.email,
      password: account.password,
    });

    expect(response.status).toBe(201);
  });
});

describe('a ministry is never left with people and no administrator (BR02)', () => {
  async function invite(admin: Account, ministryId: string, roleName: 'Músicos') {
    const roleId = roleNamed(await detail(admin, ministryId), roleName);
    const response = await api.request(
      `/ministries/${ministryId}/invitations`,
      admin.session.accessToken,
      { body: { roleId } },
    );
    return (await response.json()) as IssuedInvitation;
  }

  it('revokes the pending invitations when the only member leaves', async () => {
    const owner = await signUp(api);
    const ministryId = await createMinistry(owner);
    const issued = await invite(owner, ministryId, 'Músicos');
    await askDeletion(owner.session.accessToken, owner.password);

    const late = await signUp(api);
    const response = await api.request('/invitations/accept', late.session.accessToken, {
      body: { code: issued.code },
    });

    expect(response.status).toBe(409);
  });

  it('counts as staying whoever can still come back', async () => {
    const { admin, guest } = await ministryOfTwo('Músicos');
    await askDeletion(guest.session.accessToken, guest.password);

    const response = await askDeletion(admin.session.accessToken, admin.password);

    expect(response.status).toBe(409);
    expect(await errorMessage(response)).toBe('last_administrator');
  });

  it('lets the administrator go once the other account is erased', async () => {
    const { admin, guest } = await ministryOfTwo('Músicos');
    await askDeletion(guest.session.accessToken, guest.password);
    await expireGrace(guest.session.user.id);
    await purge();

    expect((await askDeletion(admin.session.accessToken, admin.password)).status).toBe(202);
  });

  it('does not let both administrators of a choir with musicians go', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Coordenação');
    const musician = await signUp(api);
    const issued = await invite(admin, ministryId, 'Músicos');
    await api.request('/invitations/accept', musician.session.accessToken, {
      body: { code: issued.code },
    });

    expect((await askDeletion(guest.session.accessToken, guest.password)).status).toBe(202);
    expect((await askDeletion(admin.session.accessToken, admin.password)).status).toBe(409);
  });
});

describe('removing someone who asked to be deleted', () => {
  it('holds when they come back', async () => {
    const { admin, guest, ministryId } = await ministryOfTwo('Coordenação');
    await askDeletion(guest.session.accessToken, guest.password);
    const member = await memberOf(admin, ministryId, guest);

    const removed = await api.request(
      `/ministries/${ministryId}/members/${member?.id}`,
      admin.session.accessToken,
      { method: 'PATCH', body: { status: 'revoked' } },
    );
    expect(removed.status).toBe(200);
    await login(guest.email, guest.password);

    expect((await memberOf(admin, ministryId, guest))?.status).toBe('revoked');
  });
});

describe('what the deletion leaves behind', () => {
  it('no longer undoes it once the deadline passed, even before the routine runs', async () => {
    const account = await signUp(api);
    await askDeletion(account.session.accessToken, account.password);
    await expireGrace(account.session.user.id);

    expect((await login(account.email, account.password)).status).toBe(401);
  });

  it('invalidates a reset link asked before, and erases the ones asked during the grace', async () => {
    const account = await signUp(api);
    const insertResetToken = () =>
      api.database.query(
        `INSERT INTO password_reset_tokens (token_hash, user_id, expires_at)
         VALUES ($1, $2, now() + interval '1 hour')`,
        [randomUUID().replaceAll('-', '').padEnd(64, '0'), account.session.user.id],
      );
    const tokens = async (condition = 'true') =>
      (
        await api.database.query(
          `SELECT 1 FROM password_reset_tokens WHERE user_id = $1 AND ${condition}`,
          [account.session.user.id],
        )
      ).rowCount;
    await insertResetToken();

    await askDeletion(account.session.accessToken, account.password);
    expect(await tokens('used_at IS NULL')).toBe(0);

    await insertResetToken();
    await expireGrace(account.session.user.id);
    await purge();
    expect(await tokens()).toBe(0);
  });

  it('discards old attempt counters, which are derived from e-mails', async () => {
    const aged = 'a'.repeat(64);
    const recent = 'b'.repeat(64);
    await api.database.query(
      `INSERT INTO auth_attempts (bucket, window_started_at, attempts)
       VALUES ($1, now() - interval '2 days', 1), ($2, now(), 1)`,
      [aged, recent],
    );

    await purge();

    const { rows } = await api.database.query(
      'SELECT bucket FROM auth_attempts WHERE bucket = ANY($1)',
      [[aged, recent]],
    );
    expect(rows).toEqual([{ bucket: recent }]);
  });
});

describe('an account that only enters with Google', () => {
  const enter = async (subject: string, email: string) => {
    const response = await enterWithGoogle(api, {
      idToken: await google.idToken({ email }, { subject }),
    });
    expect(response.status).toBe(200);
    return (await response.json()) as TokenSession;
  };

  it('asks without a password and comes back by entering with Google again', async () => {
    const subject = randomUUID();
    const email = googleEmail();
    const session = await enter(subject, email);

    expect((await askDeletion(session.accessToken)).status).toBe(202);
    const returned = await enter(subject, email);

    expect(returned.user.id).toBe(session.user.id);
    expect(await errorMessage(await refresh(session.refreshToken))).toBe('session_ended');
  });

  it('after the erasure, entering with Google starts a new and empty account', async () => {
    const subject = randomUUID();
    const email = googleEmail();
    const session = await enter(subject, email);
    await askDeletion(session.accessToken);
    await expireGrace(session.user.id);
    await purge();

    const returned = await enter(subject, email);

    expect(returned.user.id).not.toBe(session.user.id);
  });
});

describe('asking from the web (cookie session)', () => {
  const origin = 'http://localhost:3000';

  async function signInByCookie(account: Awaited<ReturnType<typeof signUp>>) {
    const login = await postJson(
      api,
      '/auth/cookie/login',
      { email: account.email, password: account.password },
      { origin },
    );
    const pairs = login.headers.getSetCookie().map((cookie) => cookie.split(';')[0] ?? '');
    return {
      cookie: pairs.join('; '),
      csrf: pairs.find((pair) => pair.startsWith('mm_csrf='))?.slice('mm_csrf='.length) ?? '',
    };
  }

  const ask = (password: string, headers: Record<string, string>) =>
    api.request('/me/deletion', undefined, { method: 'POST', body: { password }, headers });

  const cleared = (response: Response) =>
    response.headers
      .getSetCookie()
      .filter((cookie) => cookie.includes('Expires=Thu, 01 Jan 1970'))
      .map((cookie) => cookie.split('=')[0])
      .sort();

  it('requires the anti-CSRF token like any other write', async () => {
    const account = await signUp(api);
    const { cookie } = await signInByCookie(account);

    const forged = await ask(account.password, { cookie, origin });

    expect(forged.status).toBe(403);
    expect(await meStatus(account.session.accessToken)).toBe(200);
  });

  it('takes the session cookies away from the browser once accepted', async () => {
    const account = await signUp(api);
    const { cookie, csrf } = await signInByCookie(account);

    const accepted = await ask(account.password, { cookie, origin, 'x-csrf-token': csrf });

    expect(accepted.status).toBe(202);
    expect(cleared(accepted)).toEqual(['mm_access', 'mm_csrf', 'mm_refresh']);
  });

  it('keeps the cookies when the request is refused', async () => {
    const account = await signUp(api);
    const { cookie, csrf } = await signInByCookie(account);

    const refused = await ask('senha-errada-123', { cookie, origin, 'x-csrf-token': csrf });

    expect(refused.status).toBe(403);
    expect(cleared(refused)).toEqual([]);
  });
});

it('erases only the expired account notification records and tolerates a retry', async () => {
  const { admin, guest, ministryId } = await ministryOfTwo('Músicos');
  const { createEvent } = setlistFixtures(() => api);
  const group = await createEvent(admin.session.accessToken, ministryId);
  const space = await api.request('/me/personal-space', guest.session.accessToken, {
    method: 'PUT',
  });
  const personal = await createEvent(
    guest.session.accessToken,
    ((await space.json()) as { id: string }).id,
  );
  const id = guest.session.user.id;
  expect((await login(guest.email, guest.password)).status).toBe(200);
  for (const user of [id, admin.session.user.id]) {
    await api.database.query(
      'INSERT INTO notification_preferences (user_id,setlist_enabled,setlist_lead_days,start_enabled,start_lead_minutes) VALUES ($1,true,1,true,30)',
      [user],
    );
    await api.database.query(
      "INSERT INTO notification_deliveries (user_id,event_id,kind,due_at) VALUES ($1,$2,'start',now())",
      [user, group.id],
    );
    await api.database.query(
      "INSERT INTO push_subscriptions (id,user_id,session_id,platform,token) SELECT gen_random_uuid(),user_id,id,'android',id::text FROM auth_sessions WHERE user_id=$1",
      [user],
    );
  }
  await api.database.query(
    "INSERT INTO notification_deliveries (user_id,event_id,kind,due_at) VALUES ($1,$2,'start',now())",
    [id, personal.id],
  );
  const counts = async (user: string) =>
    (
      await api.database.query(
        `SELECT (SELECT count(*)::int FROM notification_preferences WHERE user_id=$1) AS prefs,
     (SELECT count(*)::int FROM notification_deliveries WHERE user_id=$1) AS deliveries,
     (SELECT count(*)::int FROM push_subscriptions WHERE user_id=$1) AS devices`,
        [user],
      )
    ).rows[0];
  expect(await counts(id)).toEqual({ prefs: 1, deliveries: 2, devices: 2 });
  await askDeletion(guest.session.accessToken, guest.password);
  await purge();
  expect((await counts(id)).prefs).toBe(1);
  await expireGrace(id);
  const audit = async () =>
    (
      await api.database.query(
        readFileSync(new URL('../scripts/retention-audit.sql', import.meta.url), 'utf8'),
      )
    ).rows[0];
  expect((await audit()).due).toBeGreaterThan(0);
  await expect(
    api.get(Database).run(async () => {
      await purge();
      throw new Error('simulated interruption');
    }),
  ).rejects.toThrow('simulated interruption');
  expect(await counts(id)).toEqual({ prefs: 1, deliveries: 2, devices: 2 });
  await purge();
  await purge();
  expect(await counts(id)).toEqual({ prefs: 0, deliveries: 0, devices: 0 });
  expect(await counts(admin.session.user.id)).toEqual({ prefs: 1, deliveries: 1, devices: 1 });
  expect(await audit()).toEqual({ due: 0, residual_accounts: 0 });
  // Reintroduzir um resíduo sintético por vez para verificar a cobertura da auditoria.
  await api.database.query('INSERT INTO user_credentials (user_id,email) VALUES ($1,$2)', [
    id,
    guest.email,
  ]);
  expect((await audit()).residual_accounts).toBe(1);
  await api.database.query('DELETE FROM user_credentials WHERE user_id=$1', [id]);
  await api.database.query(
    "INSERT INTO auth_sessions (user_id,expires_at) VALUES ($1,now()+interval '1 day')",
    [id],
  );
  expect((await audit()).residual_accounts).toBe(1);
  await api.database.query('DELETE FROM auth_sessions WHERE user_id=$1 AND revoked_at IS NULL', [
    id,
  ]);
  await api.database.query('UPDATE users SET email=$2 WHERE id=$1', [id, guest.email]);
  expect((await audit()).residual_accounts).toBe(1);
  await api.database.query("UPDATE users SET email='' WHERE id=$1", [id]);
  expect((await audit()).residual_accounts).toBe(0);
  await api.database.query(
    "INSERT INTO notification_deliveries (user_id,event_id,kind,due_at) VALUES ($1,$2,'start',now())",
    [id, group.id],
  );
  expect((await audit()).residual_accounts).toBe(1);
});

it('refuses cancellation and allows purge at the exact database deadline', async () => {
  const account = await signUp(api);
  const id = account.session.user.id;
  await askDeletion(account.session.accessToken, account.password);
  const db = api.get(Database);
  const deletions = api.get(AccountDeletions);
  await db.run(async () => {
    await db.query('UPDATE account_deletions SET purge_after=now() WHERE user_id=$1', [id]);
    expect(await deletions.welcomeBack(id)).toBe(false);
    await deletions.purgeDue();
    expect(
      (
        await db.query(
          'SELECT 1 FROM account_deletions WHERE user_id=$1 AND purged_at IS NOT NULL',
          [id],
        )
      ).rowCount,
    ).toBe(1);
  });
});
