import type { webcrypto } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { runner } from 'node-pg-migrate';
import { Pool } from 'pg';
import { createApp } from '../src/app';
import type { RequestLogEntry } from '../src/observability';

const audience = 'authenticated';

export interface TokenOptions {
  readonly audience?: string;
  readonly expiration?: string;
  readonly issuer?: string;
  readonly key?: webcrypto.CryptoKey;
}

export interface Harness {
  /** Acesso direto ao banco do teste, para preparar estados e conferir o que foi gravado. */
  readonly database: Pool;
  readonly issuer: string;
  /** Registros de requisição escritos pela API. */
  readonly logs: RequestLogEntry[];
  signToken(subject: string, options?: TokenOptions): Promise<string>;
  request(path: string, token?: string, init?: RequestOptions): Promise<Response>;
  stop(): Promise<void>;
}

export interface RequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH';
  readonly body?: Record<string, unknown>;
  readonly headers?: Record<string, string>;
}

/**
 * Sobe a API contra um schema descartável do PostgreSQL de teste, com um provedor de
 * identidade local. Cada arquivo de teste tem o seu, então rodam em paralelo.
 */
export async function startHarness(): Promise<Harness> {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl)
    throw new Error('Defina TEST_DATABASE_URL para executar os testes de integração.');

  const schema = `backend_test_${randomUUID().replaceAll('-', '')}`;
  const scopedUrl = new URL(databaseUrl);
  scopedUrl.searchParams.set('options', `-c search_path=${schema}`);
  const database = new Pool({ connectionString: scopedUrl.toString() });

  await runner({
    databaseUrl,
    schema,
    createSchema: true,
    migrationsTable: 'pgmigrations',
    dir: 'migrations',
    direction: 'up',
    log: () => undefined,
    // O bloqueio de migração vale para o banco inteiro: arquivos em paralelo esperam a vez.
    advisoryLockMode: 'wait',
  });

  const pair = await generateKeyPair('ES256', { extractable: true });
  const key = { ...(await exportJWK(pair.publicKey)), kid: 'integration-key', alg: 'ES256' };
  const jwks = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify({ keys: [key] }));
  });
  await new Promise<void>((resolve) => jwks.listen(0, '127.0.0.1', resolve));
  const issuer = `http://127.0.0.1:${(jwks.address() as AddressInfo).port}/auth/v1`;

  const logs: RequestLogEntry[] = [];
  const app: INestApplication = await createApp(
    {
      databaseUrl: scopedUrl.toString(),
      authAudience: audience,
      authIssuer: issuer,
      jwksUrl: `${issuer}/.well-known/jwks.json`,
    },
    { logger: false, abortOnError: false },
    (entry) => logs.push(entry),
  );
  await app.listen(0, '127.0.0.1');
  const baseUrl = `${await app.getUrl()}/api/v1`;

  return {
    database,
    issuer,
    logs,
    signToken(subject, options = {}) {
      return new SignJWT({
        email: `${subject}@example.test`,
        user_metadata: { display_name: 'Pessoa teste', isModerator: true },
      })
        .setProtectedHeader({ alg: 'ES256', kid: 'integration-key' })
        .setIssuer(options.issuer ?? issuer)
        .setAudience(options.audience ?? audience)
        .setSubject(subject)
        .setExpirationTime(options.expiration ?? '5m')
        .sign(options.key ?? pair.privateKey);
    },
    request(path, token, { method, body, headers: extra } = {}) {
      const headers = new Headers(extra);
      if (token) headers.set('authorization', `Bearer ${token}`);
      if (body) headers.set('content-type', 'application/json');
      return fetch(`${baseUrl}${path}`, {
        method: method ?? (body ? 'POST' : 'GET'),
        headers,
        body: body && JSON.stringify(body),
      });
    },
    async stop() {
      await app.close();
      jwks.closeAllConnections();
      jwks.close();
      try {
        await database.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await database.end();
      }
    },
  };
}
