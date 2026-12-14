import type { webcrypto } from 'node:crypto';
import { randomUUID } from 'node:crypto';
import { readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication, Type } from '@nestjs/common';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { runner } from 'node-pg-migrate';
import { Pool } from 'pg';
import { createApp } from '../src/app';
import type { ApplicationConfig } from '../src/config';
import type { RequestLogEntry } from '../src/observability';

const audience = 'authenticated';

const unlimited = { attempts: 10_000, windowSeconds: 60 };
/** Todas as suítes chegam do mesmo endereço; o limite real é testado à parte. */
const generousLimits: ApplicationConfig['attemptLimits'] = {
  signInByAddress: unlimited,
  signInByAccountAndAddress: unlimited,
  signInByAccount: unlimited,
  signUpByAddress: unlimited,
  resetByAddress: unlimited,
  resetByEmail: unlimited,
  confirmResetByAddress: unlimited,
  deletionNoticeByEmail: unlimited,
};

export interface TokenOptions {
  readonly audience?: string;
  readonly expiration?: string;
  readonly issuer?: string;
  readonly key?: webcrypto.CryptoKey;
}

export interface Harness {
  /** Acesso direto ao banco do teste, para preparar estados e conferir o que foi gravado. */
  readonly database: Pool;
  /** Configuração usada pela API do teste. */
  readonly config: ApplicationConfig;
  readonly baseUrl: string;
  /** Registros de requisição escritos pela API. */
  readonly logs: RequestLogEntry[];
  /** Cria a conta e uma sessão no banco e assina o token de acesso dela. */
  signToken(subject: string, options?: TokenOptions): Promise<string>;
  request(path: string, token?: string, init?: RequestOptions): Promise<Response>;
  /** Um caso de uso da API em execução, para disparar o que não tem rota, como uma rotina. */
  get<Instance>(type: Type<Instance> | (abstract new (...args: never[]) => Instance)): Instance;
  stop(): Promise<void>;
}

export interface RequestOptions {
  readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  readonly body?: Record<string, unknown>;
  readonly headers?: Record<string, string>;
}

async function insertedId(database: Pool, sql: string, values: readonly unknown[]) {
  const { rows } = await database.query<{ id: string }>(sql, [...values]);
  if (!rows[0]) throw new Error('Preparação do teste não gravou a linha esperada.');
  return rows[0].id;
}

async function createAccountSession(database: Pool, subject: string) {
  const userId = await insertedId(
    database,
    `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
     VALUES ('test', $1, $2, 'Pessoa teste')
     ON CONFLICT (auth_issuer, auth_subject) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [subject, `${subject}@example.test`],
  );
  const sessionId = await insertedId(
    database,
    `INSERT INTO auth_sessions (user_id, expires_at)
     VALUES ($1, now() + interval '1 day') RETURNING id`,
    [userId],
  );
  return { userId, sessionId };
}

/**
 * Sobe a API contra um schema descartável do PostgreSQL de teste, com uma chave de
 * assinatura própria. Cada arquivo de teste tem o seu, então rodam em paralelo.
 */
interface SeedStage {
  readonly migration: string;
  readonly seed: (database: Pool) => Promise<void>;
}

export interface HarnessOptions {
  /**
   * Aplica as migrações anteriores a `migration`, roda `seed` e só então o restante. Várias
   * etapas são dadas na ordem das migrações.
   */
  readonly seedBefore?: SeedStage | readonly SeedStage[];
}

/** Quantas migrações vêm antes da indicada; todas, se ela não existir. */
async function migrationsBefore(migration: string) {
  const files = (await readdir('migrations')).sort();
  const index = files.findIndex((file) => file.startsWith(migration));
  return index === -1 ? files.length : index;
}

export async function startHarness(
  overrides: Partial<ApplicationConfig> = {},
  { seedBefore }: HarnessOptions = {},
): Promise<Harness> {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl)
    throw new Error('Defina TEST_DATABASE_URL para executar os testes de integração.');

  const schema = `backend_test_${randomUUID().replaceAll('-', '')}`;
  const scopedUrl = new URL(databaseUrl);
  scopedUrl.searchParams.set('options', `-c search_path=${schema}`);
  const database = new Pool({ connectionString: scopedUrl.toString() });

  const migrate = (count?: number) =>
    runner({
      databaseUrl,
      schema,
      createSchema: true,
      migrationsTable: 'pgmigrations',
      dir: 'migrations',
      direction: 'up',
      log: () => undefined,
      // O bloqueio de migração vale para o banco inteiro: arquivos em paralelo esperam a vez.
      advisoryLockMode: 'wait',
      ...(count === undefined ? {} : { count }),
    });
  try {
    let applied = 0;
    for (const stage of [seedBefore ?? []].flat()) {
      const before = await migrationsBefore(stage.migration);
      // `count: 0` aplicaria todas as pendentes.
      if (before > applied) await migrate(before - applied);
      applied = before;
      await stage.seed(database);
    }
    await migrate();
  } catch (error) {
    await database.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    await database.end();
    throw error;
  }

  const pair = await generateKeyPair('ES256', { extractable: true });
  const config: ApplicationConfig = {
    databaseUrl: scopedUrl.toString(),
    authIssuer: 'http://127.0.0.1:3001',
    authAudience: audience,
    signingKey: await exportJWK(pair.privateKey),
    webOrigins: ['http://localhost:3000'],
    secureCookies: false,
    passwordResetUrl: 'http://localhost:3000/reset-password',
    mail: { kind: 'outbox', directory: join(tmpdir(), schema) },
    attemptLimits: generousLimits,
    ...overrides,
  };

  const logs: RequestLogEntry[] = [];
  const app: INestApplication = await createApp(
    config,
    { logger: false, abortOnError: false },
    (entry) => logs.push(entry),
  );
  await app.listen(0, '127.0.0.1');
  const baseUrl = `${await app.getUrl()}/api/v1`;

  return {
    database,
    config,
    baseUrl,
    logs,
    async signToken(subject, options = {}) {
      const { userId, sessionId } = await createAccountSession(database, subject);
      // `isModerator` no token nunca promove ninguém: o servidor lê o banco.
      return new SignJWT({ sid: sessionId, isModerator: true })
        .setProtectedHeader({ alg: 'ES256' })
        .setIssuer(options.issuer ?? config.authIssuer)
        .setAudience(options.audience ?? config.authAudience)
        .setSubject(userId)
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
    get(type) {
      return app.get(type);
    },
    async stop() {
      await app.close();
      await rm(join(tmpdir(), schema), { recursive: true, force: true });
      try {
        await database.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await database.end();
      }
    },
  };
}
