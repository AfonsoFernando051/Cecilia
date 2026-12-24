import { Logger } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { postJson, signUp, type TokenSession } from './auth-fixtures';
import { startHarness, type Harness } from './harness';
import { mailTo, resetTokenIn, waitForMail } from './mailbox';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const ask = (email: string) => postJson(api, '/auth/password-reset', { email });
const confirm = (token: string, password: string) =>
  postJson(api, '/auth/password-reset/confirm', { token, password });
const login = (email: string, password: string) =>
  postJson(api, '/auth/token/login', { email, password });
const refresh = (refreshToken: string) => postJson(api, '/auth/token/refresh', { refreshToken });
const meStatus = async (accessToken: string) => (await api.request('/me', accessToken)).status;

const NEW_PASSWORD = 'senha-nova-bem-longa';

/** Conta nova com o link de redefinição já recebido. */
async function accountWithLink() {
  const account = await signUp(api);
  await ask(account.email);
  const [message] = await waitForMail(api, account.email);
  return { ...account, token: resetTokenIn(message), message };
}

describe('password reset request', () => {
  it('answers the same whether or not the address has an account, mailing only the ones that exist', async () => {
    const { email } = await signUp(api);
    const unknown = `ninguem-${randomUUID()}@example.test`;

    const absent = await ask(unknown);
    const present = await ask(` ${email.toUpperCase()} `);

    // Resposta indistinguível: o pedido não revela quais endereços têm conta.
    expect(absent.status).toBe(202);
    expect(present.status).toBe(202);
    expect(await mailTo(api, email)).toHaveLength(1);
    expect(await mailTo(api, unknown)).toEqual([]);
  });

  it('mails a link to the web with the token in the fragment, for 30 minutes', async () => {
    const { message, token, session } = await accountWithLink();

    expect(message?.subject).toBe('Redefinir a senha da sua conta Cecília');
    expect(message?.text).toContain(`${api.config.passwordResetUrl}#token=${token}`);
    expect(message?.text).toContain('30 minutos');
    const { rows } = await api.database.query<{ tokenHash: string; minutes: number }>(
      `SELECT token_hash AS "tokenHash",
              round(extract(epoch FROM expires_at - created_at) / 60)::int AS minutes
       FROM password_reset_tokens WHERE user_id = $1`,
      [session.user.id],
    );
    expect(rows).toEqual([
      { tokenHash: createHash('sha256').update(token).digest('hex'), minutes: 30 },
    ]);
  });

  it('rejects a malformed address', async () => {
    expect((await ask('sem-dominio')).status).toBe(400);
  });

  it('keeps the token and the link out of the logs', async () => {
    const { token, email } = await accountWithLink();
    await confirm(token, NEW_PASSWORD);

    const written = JSON.stringify(api.logs);

    for (const secret of [token, email, NEW_PASSWORD, 'reset-password#']) {
      expect(written).not.toContain(secret);
    }
  });
});

describe('password reset confirmation', () => {
  it('replaces the password', async () => {
    const { email, password, token } = await accountWithLink();

    expect((await confirm(token, NEW_PASSWORD)).status).toBe(204);

    expect((await login(email, password)).status).toBe(401);
    expect((await login(email, NEW_PASSWORD)).status).toBe(200);
  });

  it('ends every session of the account, and no one else’s', async () => {
    const other = await signUp(api);
    const { session, email, password, token } = await accountWithLink();
    const second = (await (await login(email, password)).json()) as TokenSession;

    await confirm(token, NEW_PASSWORD);

    for (const ended of [session, second]) {
      expect(await meStatus(ended.accessToken)).toBe(401);
      expect((await refresh(ended.refreshToken)).status).toBe(401);
    }
    expect(await meStatus(other.session.accessToken)).toBe(200);
  });

  it('accepts a link only once', async () => {
    const { email, token } = await accountWithLink();
    await confirm(token, NEW_PASSWORD);

    const again = await confirm(token, 'outra-senha-bem-longa');

    expect(again.status).toBe(400);
    expect(await again.json()).toMatchObject({ message: 'invalid_reset_token' });
    expect((await login(email, NEW_PASSWORD)).status).toBe(200);
  });

  it('accepts only one of two confirmations made at the same time', async () => {
    const { token } = await accountWithLink();

    const results = await Promise.all([
      confirm(token, 'primeira-senha-longa'),
      confirm(token, 'segunda-senha-longa'),
    ]);

    expect(results.map((response) => response.status).sort()).toEqual([204, 400]);
  });

  it('refuses an expired link and keeps the password', async () => {
    const { session, email, password, token } = await accountWithLink();
    await api.database.query(
      `UPDATE password_reset_tokens SET expires_at = now() - interval '1 second'
       WHERE user_id = $1`,
      [session.user.id],
    );

    expect((await confirm(token, NEW_PASSWORD)).status).toBe(400);

    expect((await login(email, password)).status).toBe(200);
  });

  it('keeps only the newest link valid', async () => {
    const { email, token: first } = await accountWithLink();
    await ask(email);
    const messages = await waitForMail(api, email, 2);
    const second = messages.map(resetTokenIn).find((token) => token !== first);

    expect((await confirm(first, NEW_PASSWORD)).status).toBe(400);
    expect((await confirm(second ?? '', NEW_PASSWORD)).status).toBe(204);
  });

  it('refuses an unknown token and a weak password, without consuming the link', async () => {
    const { token } = await accountWithLink();

    expect((await confirm('token-inventado', NEW_PASSWORD)).status).toBe(400);
    expect((await confirm(token, 'curta')).status).toBe(400);
    expect((await confirm(token, NEW_PASSWORD)).status).toBe(204);
  });
});

describe('failed delivery', () => {
  it('answers as usual and logs the failure without the address or the link', async () => {
    // Um arquivo no lugar do diretório faz toda entrega falhar.
    const broken = await startHarness({
      mail: { kind: 'outbox', directory: `${process.cwd()}/package.json` },
    });
    const errors = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    try {
      const { email } = await signUp(broken);

      const response = await postJson(broken, '/auth/password-reset', { email });

      // A falha de envio não volta ao solicitante: a resposta segue indistinguível.
      expect(response.status).toBe(202);
      // O código do erro diz o porquê (aqui, um arquivo no lugar do diretório), sem dados.
      expect(errors).toHaveBeenCalledWith(
        expect.stringMatching(/^Password reset delivery failed \(E[A-Z]+\)$/),
      );
      expect(JSON.stringify(errors.mock.calls)).not.toContain(email);
      expect(JSON.stringify(errors.mock.calls)).not.toContain('token=');
    } finally {
      errors.mockRestore();
      await broken.stop();
    }
  }, 30_000);
});
