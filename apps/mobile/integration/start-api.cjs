const { spawn } = require('node:child_process');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const PORT = 3211;
const url = `http://127.0.0.1:${PORT}`;

async function ready(server) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) break;
    const response = await fetch(`${url}/api/v1/health/ready`).catch(() => undefined);
    if (response?.ok) return;
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error('A API de teste não subiu.');
}

module.exports = async () => {
  if (!process.env.TEST_DATABASE_URL) throw new Error('Defina TEST_DATABASE_URL.');
  const busy = await fetch(`${url}/api/v1/health/ready`).catch(() => undefined);
  if (busy) throw new Error(`Já há um servidor na porta ${PORT}.`);
  // Os testes leem os e-mails desta caixa.
  process.env.E2E_MAIL_OUTBOX = mkdtempSync(join(tmpdir(), 'missa-mail-'));
  // Direto pelo Node, e não pelo pnpm, para o sinal de encerramento chegar ao servidor.
  const server = spawn(process.execPath, ['--import', 'tsx', 'scripts/e2e-server.ts'], {
    cwd: resolve(__dirname, '../../../backend'),
    stdio: ['ignore', 'inherit', 'inherit'],
    env: {
      ...process.env,
      E2E_API_PORT: String(PORT),
      E2E_WEB_ORIGIN: 'http://localhost:3210',
    },
  });
  // Mesmo que o Jest caia, o servidor não fica para trás.
  process.once('exit', () => server.kill('SIGTERM'));
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.kill('SIGTERM');
      process.kill(process.pid, signal);
    });
  }
  globalThis.apiServer = server;
  process.env.EXPO_PUBLIC_API_MODE = 'real';
  process.env.EXPO_PUBLIC_API_URL = `${url}/api/v1`;
  process.env.EXPO_PUBLIC_OFFLINE_DOWNLOADS = 'true';
  await ready(server);
};
