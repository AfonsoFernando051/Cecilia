import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { prepare } from './prepare.mjs';

const input = {
  ...JSON.parse(readFileSync('docs/production/automation/example.json', 'utf8')),
  environment: 'production',
  ci: true,
  approved: true,
  compatible: true,
  backup: true,
  webApp: 'test-web',
  apiApp: 'test-api',
  origin: 'https://music.example.org',
};
const run = {
  name: 'CI',
  event: 'push',
  headBranch: 'main',
  headSha: input.revision,
  status: 'completed',
  conclusion: 'success',
  jobs: [
    'images',
    'verify',
    'integration-backend',
    'other-browsers (firefox)',
    'other-browsers (webkit)',
  ].map((name) => ({ name, conclusion: 'success' })),
};

test('binds the private API, public origin, migrations, health checks and tuner to the plan', () => {
  const result = prepare(input, run);
  assert.equal(result.dryRun, true);
  assert.match(result.web, /API_PROXY_TARGET = "http:\/\/test-api.internal:3001"/);
  assert.match(result.web, /NEXT_PUBLIC_TUNER = "on"/);
  assert.match(result.web, /force_https = true/);
  assert.match(result.api, /PASSWORD_RESET_URL = "https:\/\/music.example.org\/reset-password"/);
  assert.match(result.api, /release_command = "sh release.sh"/);
  assert.match(result.api, /\/api\/v1\/health\/ready/);
  assert.doesNotMatch(result.api, /http_service|\[\[services|homolog/);
  assert.equal(result.steps[0].digest, input.candidate.api);
  const rollback = prepare({ ...input, mode: 'rollback' }, run);
  assert.equal(rollback.steps[0].digest, input.current.web);
  assert.doesNotMatch(rollback.api, /release_command/);
});
test('rejects missing evidence and a run for another build or branch', () => {
  for (const change of [
    { event: 'pull_request' },
    { headBranch: 'develop' },
    { headSha: 'b'.repeat(40) },
    { conclusion: 'failure' },
    { status: 'in_progress' },
    { jobs: run.jobs.slice(1) },
    { jobs: [...run.jobs, { name: 'verify', conclusion: 'skipped' }] },
  ]) {
    assert.throws(() => prepare(input, { ...run, ...change }));
  }
});
test('keeps environments separate and refuses unapproved releases', () => {
  for (const change of [
    { environment: 'staging' },
    { backup: false },
    { approved: false },
    { apiApp: 'cecilia-api-homolog' },
    { webApp: 'cecilia-homolog' },
    { apiApp: input.webApp },
    { webApp: 'bad"\n' },
    { origin: 'https://cecilia-homolog.fly.dev' },
    { origin: 'https://user:secret@example.org' },
    { origin: 'http://example.org' },
    { origin: 'https://localhost' },
    { origin: 'https://127.0.0.1' },
    { origin: 'https://example.org/path' },
    { googleClientId: 'secret' },
  ]) {
    assert.throws(() => prepare({ ...input, ...change }, run));
  }
});
test('does not print invalid input', () => {
  const p = spawnSync(process.execPath, ['tooling/release/prepare.mjs'], {
    input: 'not-json-secret',
    encoding: 'utf8',
  });
  assert.equal(p.status, 1);
  assert.equal(p.stdout, '');
  assert.doesNotMatch(p.stderr, /not-json-secret/);
});

test('prepares only a clean annotated release at the requested commit on main', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'cecilia-tag-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  function git(...args) {
    const p = spawnSync('git', args, {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' },
    });
    assert.equal(p.status, 0, p.stderr);
    return p.stdout.trim();
  }
  git('init', '-b', 'main');
  git('config', 'user.email', 'test@example.org');
  git('config', 'user.name', 'Test');
  git('commit', '--allow-empty', '-m', 'test');
  const revision = git('rev-parse', 'HEAD');
  git('update-ref', 'refs/remotes/origin/main', revision);
  git('tag', '-a', 'v1.0.0', '-m', 'release');
  git('tag', 'v1.0.1');
  writeFileSync(join(dir, 'gh'), '#!/bin/sh\necho "$RESULT"\n', { mode: 0o700 });
  writeFileSync(join(dir, '.git/info/exclude'), 'gh\n');
  const invoke = (tag, sha = revision) =>
    spawnSync('bash', [join(process.cwd(), 'scripts/prepare-production.sh'), tag, '123'], {
      cwd: dir,
      encoding: 'utf8',
      input: JSON.stringify({ ...input, revision: sha }),
      env: {
        ...process.env,
        PATH: dir + ':' + process.env.PATH,
        RESULT: JSON.stringify({ ...run, headSha: sha }),
      },
    });
  const ok = invoke('v1.0.0');
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(JSON.parse(ok.stdout).revision, revision);
  assert.notEqual(invoke('v1.0.1').status, 0);
  assert.notEqual(invoke('v1.0.0', 'b'.repeat(40)).status, 0);
  git('update-ref', '-d', 'refs/remotes/origin/main');
  assert.notEqual(invoke('v1.0.0').status, 0);
  git('update-ref', 'refs/remotes/origin/main', revision);
  writeFileSync(join(dir, 'untracked'), 'change');
  assert.notEqual(invoke('v1.0.0').status, 0);
});
