import assert from 'node:assert/strict';
import { generateKeyPair } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness';

const firstAccount = 'account-one';
const secondAccount = 'account-two';

let api: Harness | undefined;
let database: Harness['database'] | undefined;
let firstToken: string;
let secondToken: string;

function harness(): Harness {
  assert(api);
  return api;
}

const signToken: Harness['signToken'] = (subject, options) => harness().signToken(subject, options);

const request = (path: string, token?: string, body?: Record<string, unknown>) =>
  harness().request(path, token, body ? { body } : {});

beforeAll(async () => {
  api = await startHarness();
  database = api.database;
  firstToken = await signToken(firstAccount);
  secondToken = await signToken(secondAccount);
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

describe('API v1', () => {
  it('answers liveness without credentials', async () => {
    const response = await request('/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('requires a bearer token for private data', async () => {
    const response = await request('/me');
    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe('Bearer');
    expect((await request('/ministries')).status).toBe(401);
    expect(
      (await request('/ministries', undefined, { name: 'Sem sessão', community: '' })).status,
    ).toBe(401);
  });

  it('rejects malformed, expired, forged and wrong-issuer or audience bearer tokens', async () => {
    const expired = await signToken(firstAccount, { expiration: '1s ago' });
    const wrongAudience = await signToken(firstAccount, { audience: 'other-app' });
    const wrongIssuer = await signToken(firstAccount, { issuer: 'https://example.test/auth/v1' });
    const unrelatedPair = await generateKeyPair('ES256');
    const forged = await signToken(firstAccount, { key: unrelatedPair.privateKey });
    for (const token of ['bad-token', expired, wrongAudience, wrongIssuer, forged]) {
      expect((await request('/me', token)).status).toBe(401);
    }
  });

  it('returns the account of the token, without trusting its other claims', async () => {
    const response = await request('/me', await signToken('claims-are-not-authority'));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      id: expect.any(String),
      displayName: 'Pessoa teste',
      email: 'claims-are-not-authority@example.test',
      isModerator: false,
    });
  });

  it('refuses a well-signed token whose session was revoked', async () => {
    assert(database);
    const token = await signToken('revoked-session');
    await database.query(
      `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'logout'
       WHERE user_id = (SELECT id FROM users WHERE auth_subject = 'revoked-session')`,
    );

    expect((await request('/me', token)).status).toBe(401);
  });

  it('creates a ministry and grants coordination to its creator only', async () => {
    const response = await request('/ministries', firstToken, {
      name: ' Coro Novo ',
      community: ' Comunidade Teste ',
    });
    expect(response.status).toBe(201);
    const ministry = await response.json();
    expect(ministry).toEqual({
      id: expect.any(String),
      name: 'Coro Novo',
      community: 'Comunidade Teste',
    });
    const ownMinistries = await request('/ministries', firstToken);
    expect(ownMinistries.status).toBe(200);
    expect(await ownMinistries.json()).toEqual([
      {
        ministry,
        roleName: 'Coordenação',
        memberCount: 1,
        capabilities: ['manage_members', 'manage_events', 'manage_setlists', 'publish_setlists'],
      },
    ]);

    const otherMinistries = await request('/ministries', secondToken);
    expect(otherMinistries.status).toBe(200);
    expect(await otherMinistries.json()).toEqual([]);
  });

  it('omits ministries where the account membership has been revoked', async () => {
    assert(database);
    const token = await signToken('revoked-member');
    const created = await request('/ministries', token, { name: 'Coro revogado', community: '' });
    expect(created.status).toBe(201);
    const ministry = await created.json();
    assert(ministry && typeof ministry === 'object' && 'id' in ministry);
    await database.query("UPDATE ministry_members SET status = 'revoked' WHERE ministry_id = $1", [
      ministry.id,
    ]);

    const result = await request('/ministries', token);
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual([]);
  });

  it('rolls back ministry creation if the initial membership cannot be stored', async () => {
    assert(database);
    await database.query(
      'ALTER TABLE ministry_members ADD CONSTRAINT test_reject_membership CHECK (false) NOT VALID',
    );
    try {
      const response = await request('/ministries', firstToken, {
        name: 'Coro que falhou',
        community: '',
      });
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ statusCode: 500, message: 'Internal server error' });
      const ministries = await database.query('SELECT id FROM ministries WHERE name = $1', [
        'Coro que falhou',
      ]);
      expect(ministries.rowCount).toBe(0);
    } finally {
      await database.query('ALTER TABLE ministry_members DROP CONSTRAINT test_reject_membership');
    }
  });

  it('rejects an empty title or an attempt to supply creator and permissions', async () => {
    const invalidBodies = [
      { name: ' ', community: '' },
      { name: 'Coro', community: '', createdBy: secondAccount, capabilities: ['manage_members'] },
    ];
    for (const body of invalidBodies) {
      expect((await request('/ministries', firstToken, body)).status).toBe(400);
    }
  });
});
