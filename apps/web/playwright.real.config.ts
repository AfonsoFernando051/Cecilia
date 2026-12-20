/**
 * Jornada de conta no modo real: backend de verdade com PostgreSQL e a web compilada com
 * `NEXT_PUBLIC_API_MODE=real`. Exige TEST_DATABASE_URL.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';
import { chromiumLaunch } from './e2e-real/chromium-launch';
import { SWITCH_CONTROL_PORT } from './e2e-real/network';

const WEB_PORT = 3200;
const API_PORT = 3201;
// O navegador fala com o repasse, que o teste pode cortar; o Next fica atrás dele.
const NEXT_PORT = 3202;
const web = `http://localhost:${WEB_PORT}`;
const api = `http://127.0.0.1:${API_PORT}`;

// Os testes leem os e-mails desta caixa; o valor vale para o servidor e para eles.
process.env.E2E_MAIL_OUTBOX ??= mkdtempSync(join(tmpdir(), 'missa-mail-'));

export default defineConfig({
  testDir: './e2e-real',
  outputDir: './test-results/real',
  // As demais jornadas começam em um navegador que já viu o tour.
  use: {
    baseURL: web,
    launchOptions: chromiumLaunch('chromium'),
    storageState: {
      cookies: [],
      origins: [
        { origin: web, localStorage: [{ name: '@app:onboarding:home:v1', value: 'seen' }] },
      ],
    },
  },
  // Cadastro e entrada passam por um backend de verdade (hash da senha, PostgreSQL), e o
  // Firefox e o WebKit da CI passam dos 5 s padrão: sem isso o teste falha por lentidão.
  expect: { timeout: 15_000 },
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
      command: `pnpm exec next build && pnpm exec next start --port ${NEXT_PORT}`,
      url: `http://localhost:${NEXT_PORT}/sign-in`,
      env: {
        NEXT_PUBLIC_API_MODE: 'real',
        API_PROXY_TARGET: api,
        NEXT_DIST_DIR: '.next-real',
      },
      timeout: 240_000,
    },
    {
      command: `node e2e-real/network-switch.mjs ${WEB_PORT} ${NEXT_PORT} ${SWITCH_CONTROL_PORT}`,
      url: `http://127.0.0.1:${SWITCH_CONTROL_PORT}/up`,
    },
  ],
});
