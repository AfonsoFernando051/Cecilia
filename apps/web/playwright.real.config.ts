/**
 * Jornada de conta no modo real: backend de verdade com PostgreSQL e a web compilada com
 * `NEXT_PUBLIC_API_MODE=real`. Exige TEST_DATABASE_URL.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

const WEB_PORT = 3200;
const API_PORT = 3201;
const web = `http://localhost:${WEB_PORT}`;
const api = `http://127.0.0.1:${API_PORT}`;

// Os testes leem os e-mails desta caixa; o valor vale para o servidor e para eles.
process.env.E2E_MAIL_OUTBOX ??= mkdtempSync(join(tmpdir(), 'missa-mail-'));

export default defineConfig({
  testDir: './e2e-real',
  outputDir: './test-results/real',
  use: { baseURL: web },
  workers: 1,
  webServer: [
    {
      command: 'pnpm --filter @missa/backend e2e:server',
      url: `${api}/api/v1/health/ready`,
      env: {
        E2E_API_PORT: String(API_PORT),
        E2E_WEB_ORIGIN: web,
        E2E_MAIL_OUTBOX: process.env.E2E_MAIL_OUTBOX,
      },
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
      timeout: 60_000,
    },
    {
      command: `pnpm exec next build && pnpm exec next start --port ${WEB_PORT}`,
      url: `${web}/sign-in`,
      env: {
        NEXT_PUBLIC_API_MODE: 'real',
        // Os downloads ficam desligados no modo real até o aceite em modo avião passar.
        NEXT_PUBLIC_OFFLINE_DOWNLOADS: 'true',
        API_PROXY_TARGET: api,
        NEXT_DIST_DIR: '.next-real',
      },
      timeout: 240_000,
    },
  ],
});
