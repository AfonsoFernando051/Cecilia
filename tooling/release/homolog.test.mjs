import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function simulate(t, checks, fail = '') {
  const bin = mkdtempSync(join(tmpdir(), 'cecilia-mock-'));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  writeFileSync(
    join(bin, 'fly'),
    `#!/bin/bash
case "$1" in
 deploy) echo "$*"; [[ "$*" != *"$FAIL_APP"* ]] ;;
 checks) echo "$CHECKS" ;;
 *) exit 2 ;;
esac
`,
    { mode: 0o700 },
  );
  writeFileSync(
    join(bin, 'node'),
    `#!/bin/bash
if [[ "$1" = tooling/release/smoke.mjs ]]; then
 echo "smoke $2"
 exit "$SMOKE_STATUS"
fi
exec "$NODE" "$@"
`,
    { mode: 0o700 },
  );
  return spawnSync('bash', ['scripts/deploy-homolog.sh'], {
    encoding: 'utf8',
    env: {
      PATH: bin + ':/usr/bin:/bin',
      NODE: process.execPath,
      CHECKS: JSON.stringify(checks),
      FAIL_APP: fail || 'never',
      SMOKE_STATUS: fail === 'smoke' ? '1' : '0',
    },
  });
}

const ready = [{ name: 'ready', status: 'passing' }];
test('staging deploy checks readiness on every machine before the web and smoke tests afterwards', (t) => {
  const p = simulate(t, { one: ready });
  assert.equal(p.status, 0, p.stderr);
  assert.match(
    p.stdout,
    /backend\/fly.toml.*--no-public-ips[\s\S]*apps\/web\/fly.toml[\s\S]*smoke https:\/\/cecilia-homolog.fly.dev/,
  );
});
test('stops before publishing web on failed API deploy or missing or failing checks', (t) => {
  for (const [checks, fail] of [
    [{ one: ready }, 'backend/fly.toml'],
    [{}],
    [{ one: ready, two: [] }],
    [{ one: ready, two: [{ name: 'ready', status: 'critical' }] }],
  ]) {
    const p = simulate(t, checks, fail);
    assert.notEqual(p.status, 0);
    assert.doesNotMatch(p.stdout, /apps\/web/);
  }
});
test('propagates post-deployment failures', (t) => {
  assert.notEqual(simulate(t, { one: ready }, 'smoke').status, 0);
});
