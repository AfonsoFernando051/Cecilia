import { createServer } from 'node:http';
import { once } from 'node:events';
import { expect, it, vi } from 'vitest';
import { requestLogging } from './request-log';
import { Metrics, listenForMetrics } from './metrics';
import { Loki } from './loki';

it('uses a server reference, never the caller text, and detects an interrupted response', async () => {
  const write = vi.fn();
  const server = createServer((req, res) =>
    requestLogging(write)(req, res, () => {
      res.write('partial');
      res.destroy();
    }),
  );
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('missing address');
    await fetch('http://127.0.0.1:' + addr.port + '/secret', {
      headers: { 'X-Request-Id': 'private' },
    }).catch(() => undefined);
    await vi.waitFor(() => expect(write).toHaveBeenCalledOnce());
    expect(write.mock.calls[0]?.[0]).toMatchObject({
      aborted: true,
      status: 0,
      route: 'unmatched',
    });
    expect(JSON.stringify(write.mock.calls)).not.toContain('private');
  } finally {
    server.close();
  }
});

const entry = {
  level: 'error',
  requestId: '189b184e-12c1-4cad-ae02-61bfb1ab14a1',
  method: 'GET',
  route: '/api/v1/songs',
  status: 503,
  durationMs: 500,
} as const;
it('exposes bounded HTTP and task metrics only on the dedicated listener', async () => {
  const metrics = new Metrics();
  metrics.observe(entry);
  metrics.observe({ ...entry, aborted: true, status: 0 });
  metrics.job('account_purge', true);
  metrics.job('account_purge', false);
  const server = await listenForMetrics(metrics, 0, '127.0.0.1');
  try {
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('missing address');
    const url = 'http://127.0.0.1:' + addr.port;
    expect((await fetch(url + '/api/v1/metrics')).status).toBe(404);
    const response = await fetch(url + '/metrics');
    expect(response.headers.get('content-type')).toContain('text/plain');
    const body = await response.text();
    expect(body).toContain('status_class="5xx",outcome="completed"} 1');
    expect(body).toContain('outcome="aborted"} 1');
    expect(body).toContain('le="0.5"} 1');
    expect(body).toContain('le="+Inf"} 1');
    expect(body).toMatch(/last_success_timestamp_seconds\{task="account_purge"\} [1-9]/);
    expect(body).toContain('task="account_purge",result="failure"} 1');
    expect(body).not.toContain(entry.requestId);
  } finally {
    server.close();
  }
});
it('counts push deliveries by channel, reminder kind and result only', () => {
  const metrics = new Metrics();
  metrics.pushDelivery('android', 'setlist', 'sent');
  metrics.pushDelivery('android', 'setlist', 'sent');
  metrics.pushDelivery('web', 'start', 'gone');

  const body = metrics.render();

  expect(body).toContain('# TYPE cecilia_push_deliveries_total counter');
  expect(body).toContain(
    'cecilia_push_deliveries_total{channel="android",kind="setlist",result="sent"} 2',
  );
  expect(body).toContain(
    'cecilia_push_deliveries_total{channel="web",kind="start",result="gone"} 1',
  );
});
it('counts device subscriptions by channel and result, and the expired ones removed', () => {
  const metrics = new Metrics();
  metrics.pushSubscription('web', 'active');
  metrics.pushSubscription('web', 'refused');
  metrics.pushSubscription('web', 'active');
  metrics.pushSubscription('ios', 'unavailable');
  metrics.pushSubscriptionExpired('web');

  const body = metrics.render();

  expect(body).toContain('# TYPE cecilia_push_subscriptions_total counter');
  expect(body).toContain('cecilia_push_subscriptions_total{channel="web",result="active"} 2');
  expect(body).toContain('cecilia_push_subscriptions_total{channel="web",result="refused"} 1');
  expect(body).toContain('cecilia_push_subscriptions_total{channel="ios",result="unavailable"} 1');
  expect(body).toContain('# TYPE cecilia_push_subscriptions_expired_total counter');
  expect(body).toContain('cecilia_push_subscriptions_expired_total{channel="web"} 1');
});
it('bounds Loki batches, omits extra fields and survives a rejected upload', async () => {
  const send = vi
    .fn()
    .mockRejectedValueOnce(new Error('secret'))
    .mockResolvedValue(new Response(null, { status: 204 }));
  const metrics = new Metrics();
  const loki = new Loki(
    'https://logs-test.grafana.net/loki/api/v1/push',
    '123',
    'private',
    metrics,
    send,
  );
  const extra = { ...entry, body: 'secret' };
  for (let i = 0; i < 110; i++) loki.enqueue(extra);
  await loki.flush();
  expect(send).toHaveBeenCalledOnce();
  const options = send.mock.calls[0]?.[1];
  expect(options.redirect).toBe('error');
  expect(options.body).not.toContain('secret');
  expect(JSON.parse(options.body).streams[0].values).toHaveLength(100);
  expect(metrics.render()).toContain('cecilia_log_dropped_total 110');
  loki.enqueue(entry);
  await loki.flush();
  expect(send).toHaveBeenCalledTimes(2);
});

it('rejects non-Grafana destinations and incomplete credentials', () => {
  const metrics = new Metrics();
  expect(Loki.fromEnvironment({}, metrics)).toBeUndefined();
  expect(() =>
    Loki.fromEnvironment({ LOKI_URL: 'https://logs-test.grafana.net/loki/api/v1/push' }, metrics),
  ).toThrow();
  expect(() =>
    Loki.fromEnvironment(
      {
        LOKI_URL: 'https://logs-test.grafana.net.evil.test/loki/api/v1/push',
        LOKI_USER: '123',
        LOKI_TOKEN: 'secret',
      },
      metrics,
    ),
  ).toThrow();
});

it('keeps errors over successes when the free export queue is full and skips probes', async () => {
  const send = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
  const metrics = new Metrics();
  const loki = new Loki(
    'https://logs-test.grafana.net/loki/api/v1/push',
    '123',
    'private',
    metrics,
    send,
  );
  loki.enqueue({ ...entry, route: '/api/v1/health/ready' });
  for (let i = 0; i < 100; i++) loki.enqueue({ ...entry, level: 'info', status: 200 });
  loki.enqueue(entry);
  await loki.flush();
  const body = send.mock.calls[0]?.[1].body;
  expect(body).not.toContain('health');
  expect(
    JSON.parse(body).streams[0].values.filter(
      (pair: [string, string]) => JSON.parse(pair[1]).status === 503,
    ),
  ).toHaveLength(1);
  expect(metrics.render()).toContain('cecilia_log_dropped_total 1\n');
});
