import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  closeSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const script = fileURLToPath(new URL('./daily.sh', import.meta.url));

it('keeps the output of every step when the log is redirected to a file', () => {
  const folder = mkdtempSync(join(tmpdir(), 'daily-'));
  try {
    const proposals = join(folder, 'propostas.csv');
    writeFileSync(proposals, 'id\n');
    const fakePnpm = join(folder, 'pnpm');
    writeFileSync(
      fakePnpm,
      `#!/usr/bin/env bash
case "$3" in
  channels) echo 'channels output' ;;
  propose) echo 'proposal summary'; echo '${proposals}' ;;
  apply) echo 'apply output' ;;
esac
`,
    );
    chmodSync(fakePnpm, 0o755);
    const logFile = join(folder, 'daily.log');
    const log = openSync(logFile, 'w');
    const run = spawnSync('bash', [script, 'lote'], {
      env: {
        PATH: `${folder}:${process.env.PATH ?? ''}`,
        CATALOG_MODERATOR_EMAIL: 'moderacao@exemplo.com',
      },
      stdio: ['ignore', log, log],
    });
    closeSync(log);

    expect(run.status).toBe(0);
    expect(readFileSync(logFile, 'utf8')).toBe(
      `channels output\nproposal summary\n${proposals}\napply output\n`,
    );
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
