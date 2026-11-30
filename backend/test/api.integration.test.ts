import assert from 'node:assert/strict';
import type { webcrypto } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { runner } from 'node-pg-migrate';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

const audience = 'authenticated';
const firstAccount = 'account-one';
const secondAccount = 'account-two';
const schema = `backend_test_${randomUUID().replaceAll('-', '')}`;

let app: INestApplication | undefined;
let database: Pool | undefined;
let jwks: ReturnType<typeof createServer> | undefined;
let baseUrl: string;
let issuer: string;
let privateKey: webcrypto.CryptoKey;
let firstToken: string;
let secondToken: string;

async function signToken(
  subject: string,
  options: {
    audience?: string;
    expiration?: string;
    issuer?: string;
    key?: webcrypto.CryptoKey;
  } = {},
) {
  return new SignJWT({
    email: `${subject}@example.test`,
    user_metadata: { display_name: 'Pessoa teste', isModerator: true },
  })
    .setProtectedHeader({ alg: 'ES256', kid: 'integration-key' })
    .setIssuer(options.issuer ?? issuer)
    .setAudience(options.audience ?? audience)
    .setSubject(subject)
    .setExpirationTime(options.expiration ?? '5m')
    .sign(options.key ?? privateKey);
}

async function request(path: string, token?: string, body?: Record<string, unknown>) {
  const headers = new Headers();
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (body) headers.set('content-type', 'application/json');
  return fetch(`${baseUrl}${path}`, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body && JSON.stringify(body),
  });
}

beforeAll(async () => {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl)
    throw new Error('Defina TEST_DATABASE_URL para executar os testes de integração.');

  const scopedUrl = new URL(databaseUrl);
  scopedUrl.searchParams.set('options', `-c search_path=${schema}`);
  database = new Pool({ connectionString: scopedUrl.toString() });

  await runner({
    databaseUrl,
    schema,
    createSchema: true,
    migrationsTable: 'pgmigrations',
    dir: 'migrations',
    direction: 'up',
    log: () => undefined,
  });

  const pair = await generateKeyPair('ES256', { extractable: true });
  privateKey = pair.privateKey;
  const key = { ...(await exportJWK(pair.publicKey)), kid: 'integration-key', alg: 'ES256' };
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ keys: [key] }));
  });
  jwks = server;
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}/auth/v1`;
  app = await createApp(
    {
      databaseUrl: scopedUrl.toString(),
      authAudience: audience,
      authIssuer: issuer,
      jwksUrl: `${issuer}/.well-known/jwks.json`,
    },
    { logger: false, abortOnError: false },
  );
  await app.listen(0, '127.0.0.1');
  baseUrl = `${await app.getUrl()}/api/v1`;
  firstToken = await signToken(firstAccount);
  secondToken = await signToken(secondAccount);
}, 15_000);

afterAll(async () => {
  await app?.close();
  jwks?.closeAllConnections();
  jwks?.close();
  if (database) {
    try {
      await database.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    } finally {
      await database.end();
    }
  }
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

  it('provisions exactly one account when first requests arrive together', async () => {
    const token = await signToken('first-login-race');
    const responses = await Promise.all(Array.from({ length: 5 }, () => request('/me', token)));
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200, 200]);
    const accounts = await Promise.all(responses.map((response) => response.json()));
    expect(accounts[0]).toEqual({
      id: expect.any(String),
      displayName: 'Pessoa teste',
      email: 'first-login-race@example.test',
      isModerator: false,
    });
    expect(accounts).toEqual(Array.from({ length: 5 }, () => accounts[0]));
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
