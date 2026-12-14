/** Senha para a conta criada pelo Google, para entrar também com o e-mail dela (ADR-038). */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { postJson, signUp, type TokenSession } from './auth-fixtures';
import { enterWithGoogle, googleEmail, startGoogle } from './google-fixtures';
import { startHarness, type Harness } from './harness';

let google: Awaited<ReturnType<typeof startGoogle>>;
let api: Harness;
let withoutGoogle: Harness;

const PASSWORD = 'senha-nova-do-google';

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

/** Conta criada pelo Google, com a sessão que ele abriu. */
async function createdWithGoogle() {
  const subject = randomUUID();
  const email = googleEmail();
  const response = await enterWithGoogle(api, {
    idToken: await google.idToken({ email }, { subject }),
  });
  expect(response.status).toBe(200);
  return { subject, email, session: (await response.json()) as TokenSession };
}

const createPassword = (
  accessToken: string | undefined,
  body: Record<string, unknown>,
  harness: Harness = api,
) => harness.request('/me/password', accessToken, { method: 'POST', body });

const confirmedBy = async (subject: string, password = PASSWORD) => ({
  idToken: await google.idToken({}, { subject }),
  password,
});

const login = (email: string, password = PASSWORD) =>
  postJson(api, '/auth/token/login', { email, password });

const methodsOf = async (accessToken: string) =>
  (await api.request('/me/sign-in-methods', accessToken)).json();

async function refusal(response: Response) {
  return [response.status, ((await response.json()) as { message?: string }).message];
}

describe('creating a password for an account created with Google', () => {
  it('lets the account enter with its e-mail and the password, and still with Google', async () => {
    const { subject, email, session } = await createdWithGoogle();

    const response = await createPassword(session.accessToken, await confirmedBy(subject));

    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await methodsOf(session.accessToken)).toEqual({ password: true, google: true });
    const withPassword = await login(email);
    expect(withPassword.status).toBe(200);
    expect(((await withPassword.json()) as TokenSession).user).toEqual(session.user);
    const withGoogle = await enterWithGoogle(api, {
      idToken: await google.idToken({}, { subject }),
    });
    expect(((await withGoogle.json()) as TokenSession).user).toEqual(session.user);
    // Nada foi trocado, só acrescentado: a sessão que pediu continua aberta.
    expect((await api.request('/me', session.accessToken)).status).toBe(200);
  });

  it('asks for the Google account linked to it, so a stolen session alone cannot add a way in', async () => {
    const { email, session } = await createdWithGoogle();
    const someoneElse = await createdWithGoogle();

    for (const subject of [someoneElse.subject, randomUUID()]) {
      const response = await createPassword(session.accessToken, await confirmedBy(subject));
      expect(await refusal(response)).toEqual([403, 'other_google_account']);
    }

    expect((await createPassword(session.accessToken, { password: PASSWORD })).status).toBe(400);
    expect(await methodsOf(session.accessToken)).toEqual({ password: false, google: true });
    expect((await login(email)).status).toBe(401);
  });

  it('refuses a Google credential that does not check out, as 403 and not as a lost session', async () => {
    const { session } = await createdWithGoogle();

    const response = await createPassword(session.accessToken, {
      idToken: await google.idToken({}, { audience: 'outro.apps.googleusercontent.com' }),
      password: PASSWORD,
    });

    expect(await refusal(response)).toEqual([403, 'invalid_google_credential']);
    expect((await api.request('/me', session.accessToken)).status).toBe(200);
  });

  it('follows the sign-up rules for the password', async () => {
    const { subject, session } = await createdWithGoogle();

    const response = await createPassword(session.accessToken, await confirmedBy(subject, 'curta'));

    expect(response.status).toBe(400);
    expect(await methodsOf(session.accessToken)).toEqual({ password: false, google: true });
  });

  it('leaves an existing password alone: changing it is the e-mail recovery', async () => {
    const account = await signUp(api);
    const subject = randomUUID();
    const linked = await api.request('/me/google', account.session.accessToken, {
      method: 'POST',
      body: { idToken: await google.idToken({}, { subject }), password: account.password },
    });
    expect(linked.status).toBe(204);

    const response = await createPassword(account.session.accessToken, await confirmedBy(subject));

    expect(await refusal(response)).toEqual([409, 'password_already_set']);
    expect((await login(account.email, account.password)).status).toBe(200);
    expect((await login(account.email)).status).toBe(401);
  });

  it('saves only one of two passwords asked at the same time', async () => {
    const { subject, email, session } = await createdWithGoogle();

    const responses = await Promise.all([
      createPassword(session.accessToken, await confirmedBy(subject, 'primeira-senha')),
      createPassword(session.accessToken, await confirmedBy(subject, 'segunda-senha')),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([204, 409]);
    const accepted = responses[0]?.status === 204 ? 'primeira-senha' : 'segunda-senha';
    expect((await login(email, accepted)).status).toBe(200);
  });

  it('needs a session', async () => {
    const response = await createPassword(undefined, await confirmedBy(randomUUID()));

    expect(response.status).toBe(401);
  });

  it('answers 503 where Google is not configured', async () => {
    const account = await signUp(withoutGoogle);
    // Sem Google não se cria conta por ele: a conta sem senha é feita à mão.
    await withoutGoogle.database.query(
      'UPDATE user_credentials SET password_hash = NULL WHERE user_id = $1',
      [account.session.user.id],
    );

    const response = await createPassword(
      account.session.accessToken,
      { idToken: 'x', password: PASSWORD },
      withoutGoogle,
    );

    expect(await refusal(response)).toEqual([503, 'google_sign_in_unavailable']);
  });
});
