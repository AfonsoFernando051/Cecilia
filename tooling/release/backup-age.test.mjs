import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { backupAge } from './backup-age.mjs';

const now = Date.parse('2026-12-22T12:00:00Z');
const full = {
  type: 'full',
  status: 'completed',
  start: '2026-12-21T12:00:00Z',
  stop: '2026-12-21T12:01:00Z',
};
test('measures from the most recent completed full backup start, inclusive at 24h', () => {
  const recent = { ...full, start: '2026-12-22T11:00:00Z', stop: '2026-12-22T11:00:02Z' };
  assert.equal(backupAge([recent, full], now), 3600000);
  assert.equal(backupAge([full], now), 86400000);
  assert.throws(() => backupAge([full], now + 1));
});
test('does not accept missing, failed, incomplete or inconsistent snapshots', () => {
  for (const change of [
    { status: 'failed' },
    { status: 'running' },
    { type: 'incremental' },
    { stop: null },
    { start: 'invalid' },
    { stop: '2026-12-21T11:00:00Z' },
    { stop: '2026-12-23T00:00:00Z' },
  ]) {
    assert.throws(() => backupAge([{ ...full, ...change }], now));
  }
  assert.throws(() => backupAge([], now));
});
test('does not log backup identifiers on errors', () => {
  const result = spawnSync(process.execPath, ['tooling/release/backup-age.mjs'], {
    input: 'private-id',
    encoding: 'utf8',
  });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.doesNotMatch(result.stderr, /private-id/);
});
