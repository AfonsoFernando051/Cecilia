/**
 * Sobe a API para os testes de ponta a ponta do modo real: schema descartável no banco de
 * teste, chave de assinatura nova e e-mail na caixa local. Remove o schema ao encerrar.
 */
import { normalizeSearchText } from '@missa/domain';
import { exportJWK, generateKeyPair } from 'jose';
import { runner } from 'node-pg-migrate';
import { Pool } from 'pg';
import { createApp } from '../src/app';
import { readEnvironment } from '../src/config';
import { generateVapidKeys } from '../src/notifications/infrastructure/vapid-keys';
import { DEFAULT_ATTEMPT_LIMITS } from '../src/identity/application/attempt-limiter';
import { Argon2Passwords } from '../src/identity/infrastructure/argon2-passwords';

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

/**
 * Cifras fictícias já publicadas e uma conta de moderação, só para o teste de navegador.
 * Sem músicas publicadas não há repertório a montar. A evidência de autorização é registrada
 * como a moderação faria (BR05).
 */
async function seedCatalog() {
  const database = new Pool({ connectionString: scopedUrl.toString() });
  try {
    const { rows } = await database.query<{ id: string }>(
      `INSERT INTO users (auth_issuer, auth_subject, email, display_name, is_moderator)
       VALUES ('e2e-seed', 'moderacao', 'moderacao@example.test', 'Moderação do teste', true)
       RETURNING id`,
    );
    const moderatorId = rows[0]?.id;
    // Quem modera entra pelo app como qualquer pessoa: a conta tem e-mail e senha.
    await database.query(
      `INSERT INTO user_credentials (user_id, email, password_hash)
       VALUES ($1, 'moderacao@example.test', $2)`,
      [moderatorId, await new Argon2Passwords().hash('senha-da-moderacao-e2e')],
    );
    for (const [title, moment] of [
      ['Caminho de Teste', 'entrance'],
      ['Comunhão de Teste', 'communion'],
    ] as const) {
      const song = await database.query<{ id: string }>(
        `INSERT INTO songs (title, artist, status, submitted_by, moments, themes, search_text)
         VALUES ($1, 'Autor fictício', 'published', $2, ARRAY[$3], ARRAY['mass'], $4) RETURNING id`,
        [title, moderatorId, moment, normalizeSearchText(`${title} Autor fictício`)],
      );
      const artist = await database.query<{ id: string }>(
        `INSERT INTO artists (name, search_key) VALUES ('Autor fictício', 'autor ficticio')
         ON CONFLICT (search_key) DO UPDATE SET search_key = EXCLUDED.search_key RETURNING id`,
      );
      await database.query(
        'INSERT INTO song_artists (song_id, artist_id, position) VALUES ($1, $2, 0)',
        [song.rows[0]?.id, artist.rows[0]?.id],
      );
      await database.query(
        `INSERT INTO song_versions (song_id, revision, chordpro, original_key, status, created_by)
         VALUES ($1, 1, $2, 'G', 'published', $3)`,
        [song.rows[0]?.id, `{title: ${title}}\n[G]Letra fictícia de [D]teste`, moderatorId],
      );
    }
  } finally {
    await database.end();
  }
}
await seedCatalog();

const { privateKey } = await generateKeyPair('ES256', { extractable: true });
const vapid = generateVapidKeys();
const config = readEnvironment({
  DATABASE_URL: scopedUrl.toString(),
  AUTH_ISSUER: `http://127.0.0.1:${port}`,
  AUTH_AUDIENCE: 'missa-e2e',
  AUTH_SIGNING_KEY: JSON.stringify(await exportJWK(privateKey)),
  WEB_ORIGINS: webOrigin,
  PASSWORD_RESET_URL: `${webOrigin}/reset-password`,
  MAIL_OUTBOX_DIR: outbox,
  // Opcional: só para experimentar "Continuar com o Google" na mão; os testes não o definem.
  ...(process.env.GOOGLE_CLIENT_ID ? { GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID } : {}),
  // Opcional, como o Google: para receber no aparelho os avisos por push (ADR-044).
  ...(process.env.FCM_SERVICE_ACCOUNT
    ? { FCM_SERVICE_ACCOUNT: process.env.FCM_SERVICE_ACCOUNT }
    : {}),
  // Um par VAPID novo a cada execução: as jornadas ativam o navegador contra este servidor.
  WEB_PUSH_PUBLIC_KEY: vapid.publicKey,
  WEB_PUSH_PRIVATE_KEY: vapid.privateKey,
  WEB_PUSH_SUBJECT: 'mailto:avisos@cecilia.test',
});

// A suíte inteira cria suas contas de um só endereço e passaria do limite de cadastros. Os
// demais limites valem como em produção; este é coberto pelos testes do backend.
const app = await createApp(
  {
    ...config,
    attemptLimits: {
      ...DEFAULT_ATTEMPT_LIMITS,
      signUpByAddress: { attempts: 500, windowSeconds: 3600 },
    },
  },
  { abortOnError: false, logger: ['error'] },
);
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
