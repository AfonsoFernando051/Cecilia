import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan } from './plan.mjs';
const input = {
  mode: 'promote',
  environment: 'staging',
  revision: 'a'.repeat(40),
  ci: true,
  backup: true,
  compatible: true,
  approved: true,
  current: { api: 'sha256:' + 'b'.repeat(64), web: 'sha256:' + 'c'.repeat(64) },
  candidate: { api: 'sha256:' + 'd'.repeat(64), web: 'sha256:' + 'e'.repeat(64) },
};
test('promotes API before web and checks both', () => {
  const steps = plan(input);
  assert.deepEqual(
    steps.map((step) => step.action),
    ['api', 'check-ready', 'web', 'check-journey'],
  );
  assert.equal(steps[0].digest, input.candidate.api);
});
test('rollback uses previous images, web first, without down migration', () => {
  const steps = plan({ ...input, mode: 'rollback' });
  assert.deepEqual(
    steps.map((step) => step.action),
    ['web', 'check-web', 'api', 'check-ready', 'check-journey'],
  );
  assert.equal(steps[0].digest, input.current.web);
  assert.equal(steps[2].digest, input.current.api);
});
test('rejects incomplete evidence, mutable artifacts and undefined targets', () => {
  for (const change of [
    { ci: false },
    { backup: false },
    { approved: 1 },
    { compatible: false },
    { mode: 'deploy' },
    { environment: 'other' },
    { revision: 'main' },
    { current: null },
    { candidate: { api: 'latest', web: 'latest' } },
  ])
    assert.throws(() => plan({ ...input, ...change }));
});
