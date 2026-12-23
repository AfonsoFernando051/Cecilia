import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkLoad } from './load-report.mjs';

const rows = ['catalog', 'setlist', 'download'].flatMap((scenario) =>
  [10, 50, 100, 250, 500].map((concurrency) => ({
    scenario,
    concurrency,
    requests: concurrency * 3,
    errors: 0,
    p50: 5,
    p95: concurrency > 100 ? 900 : 500,
    p99: 1000,
  })),
);
test('accepts exactly 500 ms at 100 users and distinguishes stress levels', () => {
  assert.deepEqual(checkLoad(rows), { requests: 8190, worstP95: 500 });
});
test('rejects missing or corrupt measurements and regressions at the reference load', () => {
  const change = (patch) =>
    rows.map((row) =>
      row.concurrency === 100 && row.scenario === 'setlist' ? { ...row, ...patch } : row,
    );
  for (const report of [
    [],
    rows.slice(1),
    [...rows.slice(1), rows[1]],
    change({ errors: 1 }),
    change({ requests: 299 }),
    change({ p95: 501 }),
    change({ p95: null }),
    change({ p50: 600 }),
    change({ p99: -1 }),
  ]) {
    assert.throws(() => checkLoad(report));
  }
});
