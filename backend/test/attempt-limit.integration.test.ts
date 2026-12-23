import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { newCredentials, postJson, signUp } from './auth-fixtures';
import { startHarness, type Harness } from './harness';

let api: Harness;
let behindProxy: Harness;
let behindPlatform: Harness;

beforeAll(async () => {
  // Sem sobrescrever, valem os limites de produção.
  api = await startHarness({ attemptLimits: undefined });
  behindProxy = await startHarness({ attemptLimits: undefined, trustedProxies: 'loopback' });
  behindPlatform = await startHarness({
    attemptLimits: undefined,
    clientIpHeader: 'fly-client-ip',
  });
}, 60_000);

afterAll(async () => {
  await api?.stop();
  await behindProxy?.stop();
  await behindPlatform?.stop();
});

beforeEach(async () => {
  await api.database.query('DELETE FROM auth_attempts');
  await behindProxy.database.query('DELETE FROM auth_attempts');
  await behindPlatform.database.query('DELETE FROM auth_attempts');
});

const login = (
  email: string,
  password = 'senha-errada-123',
  headers?: Record<string, string>,
  server = api,
) => postJson(server, '/auth/token/login', { email, password }, headers);

const unknownAddress = () => `ninguem-${randomUUID()}@example.test`;

async function failures(count: number, email: string) {
  const statuses: number[] = [];
  for (let attempt = 0; attempt < count; attempt += 1) {
    statuses.push((await login(email)).status);
  }
  return statuses;
}

const FIVE_REFUSALS = [401, 401, 401, 401, 401];

describe('sign-in attempts', () => {
  it('blocks the account after 5 failures from one address, even with the right password', async () => {
    const { email, password } = await signUp(api);

    expect(await failures(5, email)).toEqual(FIVE_REFUSALS);
    const blocked = await login(email, password);

    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toMatchObject({ message: 'too_many_attempts' });
    const retryAfter = Number(blocked.headers.get('retry-after'));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(900);
  });

  it('answers the same way for an address that has no account', async () => {
    const email = unknownAddress();

    expect(await failures(6, email)).toEqual([...FIVE_REFUSALS, 429]);
  });

  it('does not block other accounts used from the same address', async () => {
    await failures(6, unknownAddress());
    const { email, password } = await signUp(api);

    expect((await login(email, password)).status).toBe(200);
  });

  it('forgets earlier failures after a successful sign-in', async () => {
    const { email, password } = await signUp(api);
    await failures(4, email);

    expect((await login(email, password)).status).toBe(200);

    expect(await failures(5, email)).toEqual(FIVE_REFUSALS);
  });

  it('allows new attempts after 15 minutes', async () => {
    const email = unknownAddress();
    await failures(6, email);

    await api.database.query(
      `UPDATE auth_attempts SET window_started_at = window_started_at - interval '15 minutes'`,
    );

    expect((await login(email)).status).toBe(401);
  });

  it('counts the cookie and the token routes together', async () => {
    const email = unknownAddress();
    await failures(5, email);

    const byCookie = await postJson(
      api,
      '/auth/cookie/login',
      { email, password: 'senha-errada-123' },
      { origin: 'http://localhost:3000' },
    );

    expect(byCookie.status).toBe(429);
  });

  it('ignores X-Forwarded-For unless the proxy is trusted', async () => {
    const email = unknownAddress();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await login(email, undefined, { 'x-forwarded-for': `203.0.113.${attempt}` });
    }

    const spoofed = await login(email, undefined, { 'x-forwarded-for': '203.0.113.200' });

    expect(spoofed.status).toBe(429);
  });

  it('counts by the forwarded address behind a trusted proxy', async () => {
    const email = unknownAddress();
    const from = (address: string) =>
      login(email, undefined, { 'x-forwarded-for': address }, behindProxy);
    for (let attempt = 0; attempt < 6; attempt += 1) await from('203.0.113.1');

    expect((await from('203.0.113.1')).status).toBe(429);
    expect((await from('203.0.113.2')).status).toBe(401);
  });

  it('counts by the header of the hosting platform when one is configured (ADR-024)', async () => {
    const email = unknownAddress();
    const from = (address: string) =>
      login(email, undefined, { 'fly-client-ip': address }, behindPlatform);
    for (let attempt = 0; attempt < 6; attempt += 1) await from('203.0.113.1');

    expect((await from('203.0.113.1')).status).toBe(429);
    expect((await from('203.0.113.2')).status).toBe(401);
  });

  it('counts every IPv6 address of a /64 block as one', async () => {
    const email = unknownAddress();
    const from = (address: string) =>
      login(email, undefined, { 'fly-client-ip': address }, behindPlatform);
    for (let attempt = 1; attempt <= 5; attempt += 1) await from(`2001:db8:1:2::${attempt}`);

    expect((await from('2001:db8:1:2:aaaa::1')).status).toBe(429);
    expect((await from('2001:db8:1:3::1')).status).toBe(401);
  });

  it('ignores the platform header when none is configured', async () => {
    const email = unknownAddress();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await login(email, undefined, { 'fly-client-ip': `203.0.113.${attempt}` });
    }

    const spoofed = await login(email, undefined, { 'fly-client-ip': '203.0.113.200' });

    expect(spoofed.status).toBe(429);
  });

  it('falls back to the connection address when the platform header is not an address', async () => {
    const email = unknownAddress();
    const from = (value: string) =>
      login(email, undefined, { 'fly-client-ip': value }, behindPlatform);
    for (let attempt = 0; attempt < 5; attempt += 1) await from(`inventado-${attempt}`);

    expect((await from('outro-valor')).status).toBe(429);
  });

  it('keeps no e-mail or address in the counters', async () => {
    const email = unknownAddress();
    await failures(1, email);

    const { rows } = await api.database.query('SELECT * FROM auth_attempts');

    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows)).not.toContain(email);
    expect(JSON.stringify(rows)).not.toContain('127.0.0.1');
  });
});

describe('sign-up attempts', () => {
  it('limits accounts created from one address to 20 per hour', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      statuses.push((await postJson(api, '/auth/token/signup', newCredentials())).status);
    }

    expect(statuses.slice(0, 20)).toEqual(Array.from({ length: 20 }, () => 201));
    expect(statuses[20]).toBe(429);
  }, 20_000);
});

describe('password reset attempts', () => {
  const ask = (email: string) => postJson(api, '/auth/password-reset', { email });

  it('limits requests to 3 per hour for an address, with or without account', async () => {
    const { email } = await signUp(api);

    for (const [target, answer] of [
      [email, 202],
      [unknownAddress(), 404],
    ] as const) {
      const statuses: number[] = [];
      for (let attempt = 0; attempt < 4; attempt += 1) statuses.push((await ask(target)).status);

      expect(statuses).toEqual([answer, answer, answer, 429]);
    }
  });

  it('limits guesses of reset tokens from one address to 20 per 15 minutes', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      const response = await postJson(api, '/auth/password-reset/confirm', {
        token: `palpite-${attempt}`,
        password: 'senha-bem-longa',
      });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 20)).toEqual(Array.from({ length: 20 }, () => 400));
    expect(statuses[20]).toBe(429);
  });
});
