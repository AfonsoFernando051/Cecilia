import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const green = { status: 'completed', conclusion: 'success' };
const good = {
  TAG: 'v1.0.0',
  TAG_TYPE: 'tag',
  CHANGES: '',
  ON_MAIN: '0',
  RUNS: JSON.stringify([green]),
  CHECKS: JSON.stringify({ one: [{ name: 'ready', status: 'passing' }] }),
  FAIL_APP: 'never',
};

/** Publica com `git`, `gh`, `fly` e a sonda de mentira: nada sai desta máquina. */
function publish(t, change = {}) {
  const bin = mkdtempSync(join(tmpdir(), 'cecilia-mock-'));
  t.after(() => rmSync(bin, { recursive: true, force: true }));
  const fake = (name, body) =>
    writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`, { mode: 0o700 });
  fake(
    'git',
    `case "$1" in
 fetch) ;;
 describe) [[ -n "$TAG" ]] && echo "$TAG" ;;
 cat-file) echo "$TAG_TYPE" ;;
 status) echo -n "$CHANGES" ;;
 merge-base) exit "$ON_MAIN" ;;
 rev-parse) echo abc123 ;;
 *) exit 2 ;;
esac`,
  );
  fake('gh', 'echo "$RUNS"');
  fake(
    'fly',
    `case "$1" in
 deploy) echo "$*"; [[ "$*" != *"$FAIL_APP"* ]] ;;
 checks) echo "$CHECKS" ;;
 *) exit 2 ;;
esac`,
  );
  fake(
    'node',
    `if [[ "$1" = tooling/release/smoke.mjs ]]; then echo "smoke $2"; exit; fi
exec "$NODE" "$@"`,
  );
  return spawnSync('bash', ['scripts/deploy-production.sh'], {
    encoding: 'utf8',
    env: { PATH: `${bin}:/usr/bin:/bin`, NODE: process.execPath, ...good, ...change },
  });
}

test('publishes a tagged release: API, readiness, web and then the smoke test', (t) => {
  const p = publish(t);
  assert.equal(p.status, 0, p.stderr);
  assert.match(
    p.stdout,
    /--app appcecilia-api .*fly.production.toml.*--no-public-ips[\s\S]*--app appcecilia .*fly.production.toml[\s\S]*smoke https:\/\/appcecilia.com.br/,
  );
  assert.doesNotMatch(p.stdout, /homolog/);
});

test('publishes nothing without a clean, annotated release tag of main with a green CI', (t) => {
  for (const change of [
    { TAG: '' },
    { TAG: 'v1.0.0-rc1' },
    { TAG_TYPE: 'commit' },
    { CHANGES: ' M backend/src/config.ts' },
    { ON_MAIN: '1' },
    { RUNS: '[]' },
    { RUNS: JSON.stringify([{ status: 'completed', conclusion: 'failure' }]) },
    { RUNS: JSON.stringify([{ status: 'in_progress', conclusion: '' }]) },
  ]) {
    const p = publish(t, change);
    assert.notEqual(p.status, 0, JSON.stringify(change));
    assert.doesNotMatch(p.stdout, /deploy/, JSON.stringify(change));
  }
});

test('keeps the web as it is when the API fails or is not ready', (t) => {
  for (const change of [{ FAIL_APP: 'appcecilia-api' }, { CHECKS: '{}' }]) {
    const p = publish(t, change);
    assert.notEqual(p.status, 0);
    assert.doesNotMatch(p.stdout, /apps\/web/);
  }
});

test('production uses its own domain and apps, never the staging ones', () => {
  const api = readFileSync('backend/fly.production.toml', 'utf8');
  const web = readFileSync('apps/web/fly.production.toml', 'utf8');
  for (const config of [api, web]) assert.doesNotMatch(config, /cecilia-(api-)?homolog/);
  for (const name of ['AUTH_ISSUER', 'WEB_ORIGINS']) {
    assert.ok(api.includes(`${name} = "https://appcecilia.com.br"`), name);
  }
  assert.ok(api.includes('PASSWORD_RESET_URL = "https://appcecilia.com.br/reset-password"'));
  assert.doesNotMatch(api, /^\s*\[+(http_service|services)/m);
  assert.ok(web.includes('API_PROXY_TARGET = "http://appcecilia-api.internal:3001"'));
});
