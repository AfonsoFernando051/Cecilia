/**
 * Contas criadas com o Google antes de existirem os vínculos (ADR-029) continuam entrando
 * na mesma conta, e o Google delas não pode ser vinculado a outra.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signUp } from './auth-fixtures';
import { enterWithGoogle, googleEmail, startGoogle } from './google-fixtures';
import { startHarness, type Harness } from './harness';

const MIGRATION = '1796500800000_google-links';
const subject = randomUUID();
const email = googleEmail();

let google: Awaited<ReturnType<typeof startGoogle>>;
let api: Harness;
let oldAccount = '';

beforeAll(async () => {
  google = await startGoogle();
  api = await startHarness(
    { google: google.settings },
    {
      seedBefore: {
        migration: MIGRATION,
        seed: async (database) => {
          const { rows } = await database.query<{ id: string }>(
            `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
             VALUES ('https://accounts.google.com', $1, $2, 'Conta Google antiga') RETURNING id`,
            [subject, email],
          );
          oldAccount = rows[0]?.id ?? '';
          await database.query(
            'INSERT INTO user_credentials (user_id, email, password_hash) VALUES ($1, $2, NULL)',
            [oldAccount, email],
          );
        },
      },
    },
  );
}, 60_000);

afterAll(async () => {
  await api?.stop();
  await google?.stop();
});

describe('Google accounts recorded before the links existed', () => {
  it('still enter the same account', async () => {
    const response = await enterWithGoogle(api, {
      idToken: await google.idToken({ email: googleEmail() }, { subject }),
    });

    expect(response.status).toBe(200);
    expect(((await response.json()) as { user: { id: string } }).user.id).toBe(oldAccount);
  });

  it('cannot have their Google account linked to another account', async () => {
    const other = await signUp(api);

    const response = await api.request('/me/google', other.session.accessToken, {
      method: 'POST',
      body: { idToken: await google.idToken({}, { subject }), password: other.password },
    });

    expect(response.status).toBe(409);
    expect(((await response.json()) as { message: string }).message).toBe('google_already_linked');
  });
});
