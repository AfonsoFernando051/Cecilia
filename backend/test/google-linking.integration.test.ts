/** Vincular o Google a uma conta que já existe, e entrar com ele pela web (ADR-029). */
import type { User } from '@missa/domain';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountDeletions } from '../src/identity/application/account-deletions';
import { postJson, signUp } from './auth-fixtures';
import { enterWithGoogle, googleEmail, startGoogle } from './google-fixtures';
import { startHarness, type Harness } from './harness';
import { resetTokenIn, waitForMail } from './mailbox';

let google: Awaited<ReturnType<typeof startGoogle>>;
let api: Harness;
let withoutGoogle: Harness;

const WEB = 'http://localhost:3000';

beforeAll(async () => {
  google = await startGoogle();
  api = await startHarness({ google: google.settings });
  withoutGoogle = await startHarness();
}, 60_000);

afterAll(async () => {
  await api?.stop();
  await withoutGoogle?.stop();
  await google?.stop();
});

type Account = Awaited<ReturnType<typeof signUp>>;

const link = (account: Account, body: Record<string, unknown>, harness: Harness = api) =>
  harness.request('/me/google', account.session.accessToken, { method: 'POST', body });

const linkWith = async (account: Account, subject: string, password = account.password) =>
  link(account, { idToken: await google.idToken({}, { subject }), password });

const methodsOf = async (accessToken: string) => {
  const response = await api.request('/me/sign-in-methods', accessToken);
  expect(response.status).toBe(200);
  return response.json();
};

async function refusal(response: Response) {
  return [response.status, ((await response.json()) as { message?: string }).message];
}

const enterAs = async (subject: string) => {
  const response = await enterWithGoogle(api, {
    idToken: await google.idToken({ email: googleEmail() }, { subject }),
  });
  expect(response.status).toBe(200);
  return ((await response.json()) as { user: User }).user;
};

describe('linking Google to an existing account', () => {
  it('lets the account enter with Google afterwards, as the same account', async () => {
    const account = await signUp(api);
    const subject = randomUUID();
    expect(await methodsOf(account.session.accessToken)).toEqual({ password: true, google: false });

    const response = await linkWith(account, subject);

    expect(response.status).toBe(204);
    expect(await methodsOf(account.session.accessToken)).toEqual({ password: true, google: true });
    // O Google traz outro e-mail e outro nome: a conta continua a mesma, com os dados dela.
    expect(await enterAs(subject)).toEqual(account.session.user);
    const login = await postJson(api, '/auth/token/login', {
      email: account.email,
      password: account.password,
    });
    expect(login.status).toBe(200);
  });

  it('asks for the password, so a stolen session alone cannot add a way in', async () => {
    const account = await signUp(api);
    const subject = randomUUID();

    expect(await refusal(await linkWith(account, subject, 'senha errada'))).toEqual([
      403,
      'invalid_password',
    ]);
    expect((await link(account, { idToken: await google.idToken({}, { subject }) })).status).toBe(
      400,
    );

    expect(await methodsOf(account.session.accessToken)).toEqual({ password: true, google: false });
    const attempt = await enterWithGoogle(api, {
      idToken: await google.idToken({ email: googleEmail() }, { subject }),
    });
    expect(((await attempt.json()) as { user: User }).user.id).not.toBe(account.session.user.id);
  });

  it('refuses a Google credential that does not check out, as 403 and not as a lost session', async () => {
    const account = await signUp(api);

    const forged = await link(account, {
      idToken: await google.idToken({}, { audience: 'outro.apps.googleusercontent.com' }),
      password: account.password,
    });

    expect(await refusal(forged)).toEqual([403, 'invalid_google_credential']);
    expect((await api.request('/me', account.session.accessToken)).status).toBe(200);
  });

  it('refuses a Google account that already belongs to another account', async () => {
    const owner = await signUp(api);
    const other = await signUp(api);
    const subject = randomUUID();
    expect((await linkWith(owner, subject)).status).toBe(204);

    expect(await refusal(await linkWith(other, subject))).toEqual([409, 'google_already_linked']);

    expect(await methodsOf(other.session.accessToken)).toEqual({ password: true, google: false });
  });

  it('refuses the Google account of an account that was created with Google', async () => {
    const subject = randomUUID();
    const created = await enterAs(subject);
    const other = await signUp(api);

    expect(await refusal(await linkWith(other, subject))).toEqual([409, 'google_already_linked']);
    expect(created.id).not.toBe(other.session.user.id);
  });

  it('keeps one Google account per account', async () => {
    const account = await signUp(api);
    expect((await linkWith(account, randomUUID())).status).toBe(204);

    expect(await refusal(await linkWith(account, randomUUID()))).toEqual([
      409,
      'google_already_in_account',
    ]);
  });

  it('gives the Google account to only one of two accounts that ask at the same time', async () => {
    const first = await signUp(api);
    const second = await signUp(api);
    const subject = randomUUID();

    const responses = await Promise.all([linkWith(first, subject), linkWith(second, subject)]);

    expect(responses.map((response) => response.status).sort()).toEqual([204, 409]);
  });

  it('needs a session', async () => {
    const response = await api.request('/me/google', undefined, {
      method: 'POST',
      body: { idToken: await google.idToken(), password: 'qualquer' },
    });

    expect(response.status).toBe(401);
  });

  it('answers 503 where Google is not configured', async () => {
    const account = await signUp(withoutGoogle);

    const response = await link(
      account,
      { idToken: 'x', password: account.password },
      withoutGoogle,
    );

    expect(await refusal(response)).toEqual([503, 'google_sign_in_unavailable']);
  });
});

describe('sign-in methods', () => {
  it('shows an account created with Google as having Google and no password', async () => {
    const response = await enterWithGoogle(api, {
      idToken: await google.idToken({ email: googleEmail() }),
    });
    const { accessToken } = (await response.json()) as { accessToken: string };

    expect(await methodsOf(accessToken)).toEqual({ password: false, google: true });
  });

  it('needs a session', async () => {
    expect((await api.request('/me/sign-in-methods')).status).toBe(401);
  });
});

describe('resetting the password (ADR-029)', () => {
  const NEW_PASSWORD = 'senha-nova-e-longa';

  const resetPassword = async (email: string) => {
    expect((await postJson(api, '/auth/password-reset', { email })).status).toBe(202);
    const [message] = await waitForMail(api, email);
    const response = await postJson(api, '/auth/password-reset/confirm', {
      token: resetTokenIn(message),
      password: NEW_PASSWORD,
    });
    expect(response.status).toBe(204);
  };

  const tokenOf = async (email: string) => {
    const response = await postJson(api, '/auth/token/login', { email, password: NEW_PASSWORD });
    expect(response.status).toBe(200);
    return ((await response.json()) as { accessToken: string }).accessToken;
  };

  it('ends the way in of whoever linked their own Google to the account', async () => {
    const account = await signUp(api);
    const intruder = randomUUID();
    expect((await linkWith(account, intruder)).status).toBe(204);

    await resetPassword(account.email);

    expect((await enterAs(intruder)).id).not.toBe(account.session.user.id);
    expect(await methodsOf(await tokenOf(account.email))).toEqual({
      password: true,
      google: false,
    });
  });

  it('lets the owner link Google again with the new password', async () => {
    const account = await signUp(api);
    const subject = randomUUID();
    expect((await linkWith(account, subject)).status).toBe(204);
    await resetPassword(account.email);

    const response = await api.request('/me/google', await tokenOf(account.email), {
      method: 'POST',
      body: { idToken: await google.idToken({}, { subject }), password: NEW_PASSWORD },
    });

    expect(response.status).toBe(204);
    expect((await enterAs(subject)).id).toBe(account.session.user.id);
  });

  it('keeps the Google account that created the account, which proves who owns it', async () => {
    const subject = randomUUID();
    const email = googleEmail();
    const created = await enterWithGoogle(api, {
      idToken: await google.idToken({ email }, { subject }),
    });
    const { user } = (await created.json()) as { user: User };

    await resetPassword(email);

    expect((await enterAs(subject)).id).toBe(user.id);
    expect(await methodsOf(await tokenOf(email))).toEqual({ password: true, google: true });
  });

  it('touches the link of no other account', async () => {
    const account = await signUp(api);
    const other = await signUp(api);
    const subject = randomUUID();
    expect((await linkWith(other, subject)).status).toBe(204);

    await resetPassword(account.email);

    expect((await enterAs(subject)).id).toBe(other.session.user.id);
  });
});

describe('erasing an account', () => {
  it('drops the link, so the Google account can start over', async () => {
    const account = await signUp(api);
    const subject = randomUUID();
    expect((await linkWith(account, subject)).status).toBe(204);
    expect(
      (
        await api.request('/me/deletion', account.session.accessToken, {
          method: 'POST',
          body: { password: account.password },
        })
      ).status,
    ).toBe(202);
    await api.database.query(
      "UPDATE account_deletions SET purge_after = now() - interval '1 second' WHERE user_id = $1",
      [account.session.user.id],
    );

    await api.get(AccountDeletions).purgeDue();

    const { rowCount } = await api.database.query(
      'SELECT 1 FROM user_google_links WHERE subject = $1',
      [subject],
    );
    expect(rowCount).toBe(0);
    const again = await enterAs(subject);
    expect(again.id).not.toBe(account.session.user.id);
  });
});

describe('entering with Google from the web', () => {
  const callCookie = (path: string, body: Record<string, unknown>, origin: string | null = WEB) =>
    api.request(path, undefined, {
      method: 'POST',
      body,
      headers: origin ? { origin } : {},
    });

  it('opens cookie sessions, without the tokens in the body', async () => {
    const email = googleEmail();

    const response = await callCookie('/auth/cookie/google', {
      idToken: await google.idToken({ email }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = (await response.json()) as { user: User };
    expect(Object.keys(body)).toEqual(['user']);
    expect(body.user.email).toBe(email);
    const names = response.headers.getSetCookie().map((line) => line.split('=')[0]);
    expect(names).toEqual(expect.arrayContaining(['mm_access', 'mm_refresh', 'mm_csrf']));
  });

  it('refuses other origins before reading the credential', async () => {
    const idToken = await google.idToken();

    for (const origin of ['https://evil.test', null]) {
      const response = await callCookie('/auth/cookie/google', { idToken }, origin);
      expect(response.status).toBe(403);
    }
  });

  it('finds an account that linked Google', async () => {
    const account = await signUp(api);
    const subject = randomUUID();
    expect((await linkWith(account, subject)).status).toBe(204);

    const response = await callCookie('/auth/cookie/google', {
      idToken: await google.idToken({}, { subject }),
    });

    expect(((await response.json()) as { user: User }).user).toEqual(account.session.user);
  });

  it('refuses a credential that does not check out', async () => {
    const response = await callCookie('/auth/cookie/google', {
      idToken: await google.idToken({}, { expiration: '-1m' }),
    });

    expect(await refusal(response)).toEqual([401, 'invalid_google_credential']);
  });
});
