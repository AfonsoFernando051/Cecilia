import assert from 'node:assert/strict';
import { test } from 'node:test';
import { smoke } from './smoke.mjs';
const origin = 'https://music.example.org';
function respond(path) {
  if (path.endsWith('/metrics')) return new Response(null, { status: 404 });
  if (path.startsWith('/api/')) return Response.json({ status: 'ok' });
  return new Response('<html><h1>Excluir sua conta</h1></html>', {
    headers: { 'content-type': 'text/html' },
  });
}
test('checks the web, database, operational alerts and private metrics without redirects', async () => {
  const seen = [];
  await smoke(origin, async (url, options) => {
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal);
    assert.equal(url.origin, origin);
    seen.push(url.pathname);
    return respond(url.pathname);
  });
  assert.deepEqual(seen, [
    '/delete-account',
    '/api/v1/health',
    '/api/v1/health/ready',
    '/api/v1/health/operations',
    '/metrics',
    '/api/v1/metrics',
  ]);
});
test('blocks a broken page, degraded service, exposed metrics or wrong JSON', async () => {
  for (const [path, broken] of [
    ['/delete-account', new Response('ok')],
    ['/api/v1/health', new Response('ok')],
    ['/api/v1/health/ready', new Response(null, { status: 503 })],
    ['/api/v1/health/operations', Response.json({ status: 'unavailable' })],
    ['/metrics', new Response('private')],
    ['/api/v1/metrics', new Response('private')],
  ]) {
    await assert.rejects(
      smoke(origin, async (url) => (url.pathname === path ? broken : respond(url.pathname))),
      { message: 'Falha na verificação de ' + path },
    );
  }
});
test('rejects insecure URLs or credentials before any request', async () => {
  let calls = 0;
  for (const value of [
    'http://example.org',
    'https://example.org/path',
    'https://name:secret@example.org',
    'https://example.org?key=secret',
  ]) {
    await assert.rejects(
      smoke(value, async () => {
        calls++;
        return respond('/');
      }),
    );
  }
  assert.equal(calls, 0);
});
