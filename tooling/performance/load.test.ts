import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize, localDatabase, runWave } from './load';
test('nearest rank and errors are kept separate', () => {
  const result = summarize([...Array.from({ length: 99 }, (_, i) => i + 1), 10000, null]);
  assert.equal(result.p95, 95);
  assert.equal(result.errors, 1);
  assert.equal(summarize([null]).p95, null);
});
test('refuses other servers, inherited connection options and unrelated databases', () => {
  const local = 'postgresql://postgres:1234@127.0.0.1:55489/cecilia_perf';
  assert.equal(localDatabase(local), local);
  for (const url of [
    undefined,
    local + '?host=remote',
    local.replace('127.0.0.1', 'example.org'),
    local.replace('cecilia_perf', 'postgres'),
  ])
    assert.throws(() => localDatabase(url));
});
test('one call per participant and bounded concurrent load', async () => {
  const ids = new Set<number>();
  const result = await runWave(10, async (index) => {
    ids.add(index);
    return index !== 2;
  });
  assert.equal(ids.size, 10);
  assert.equal(result.length, 10);
  assert.equal(summarize(result).errors, 1);
  await assert.rejects(runWave(501, async () => true));
});
