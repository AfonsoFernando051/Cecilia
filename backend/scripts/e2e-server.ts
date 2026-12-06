/**
 * Sobe a API para os testes de ponta a ponta do modo real: schema descartável no banco de
 * teste, chave de assinatura nova e e-mail na caixa local. Remove o schema ao encerrar.
 */
import { exportJWK, generateKeyPair } from 'jose';
import { runner } from 'node-pg-migrate';
import { Pool } from 'pg';
import { createApp } from '../src/app';
import { readEnvironment } from '../src/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Defina ${name}.`);
  return value;
}

const databaseUrl = required('TEST_DATABASE_URL');
const webOrigin = required('E2E_WEB_ORIGIN');
const outbox = required('E2E_MAIL_OUTBOX');
const port = required('E2E_API_PORT');

const schema = `e2e_${Date.now()}`;
await runner({
  databaseUrl,
  schema,
  createSchema: true,
  migrationsTable: 'pgmigrations',
  dir: 'migrations',
  direction: 'up',
  log: () => undefined,
  advisoryLockMode: 'wait',
});
const scopedUrl = new URL(databaseUrl);
scopedUrl.searchParams.set('options', `-c search_path=${schema}`);

const { privateKey } = await generateKeyPair('ES256', { extractable: true });
const config = readEnvironment({
  DATABASE_URL: scopedUrl.toString(),
  AUTH_ISSUER: `http://127.0.0.1:${port}`,
  AUTH_AUDIENCE: 'missa-e2e',
  AUTH_SIGNING_KEY: JSON.stringify(await exportJWK(privateKey)),
  WEB_ORIGINS: webOrigin,
  PASSWORD_RESET_URL: `${webOrigin}/reset-password`,
  MAIL_OUTBOX_DIR: outbox,
});

const app = await createApp(config, { abortOnError: false, logger: ['error'] });
await app.listen(Number(port), '127.0.0.1');

async function stop() {
  await app.close();
  const database = new Pool({ connectionString: databaseUrl });
  await database.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await database.end();
  process.exit(0);
}
process.once('SIGTERM', () => void stop());
process.once('SIGINT', () => void stop());
