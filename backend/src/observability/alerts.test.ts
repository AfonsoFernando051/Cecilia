import { it, expect } from 'vitest';
import { Alerts } from './alerts';
const read = { method: 'GET', route: '/api/v1/songs', status: 200, durationMs: 500 };
const minute = 60000;
it('ignores probes, interrupted responses and small samples, then recovers after five minutes', () => {
  const alerts = new Alerts(0);
  for (let i = 0; i < 100; i++) {
    alerts.record({ ...read, status: 503, route: '/api/v1/health/operations' }, 100);
    alerts.record({ ...read, aborted: true, status: 0 }, 100);
  }
  for (let i = 0; i < 99; i++) alerts.record({ ...read, status: i < 5 ? 500 : 200 }, 100);
  expect(alerts.active(200)).toEqual([]);
  alerts.record(read, 200);
  expect(alerts.active(300)).toEqual(['http_5xx']);
  expect(alerts.active(5 * minute + 300)).toEqual([]);
});
it('tracks slow successful reads, excluding downloads, and expires the window', () => {
  const alerts = new Alerts(0);
  for (let i = 0; i < 100; i++) {
    alerts.record({ ...read, durationMs: 1000, route: '/api/v1/events/:id/offline-manifest' }, 0);
    alerts.record({ ...read, durationMs: i < 5 ? 501 : 500 }, 0);
  }
  expect(alerts.active(0)).toEqual([]);
  alerts.record({ ...read, durationMs: 501 }, 0);
  expect(alerts.active(0)).toEqual(['slow_reads']);
  expect(alerts.active(10 * minute)).toEqual([]);
});
it('detects a stalled purge even without an initial success and clears after recovery', () => {
  const alerts = new Alerts(0);
  expect(alerts.active(120 * minute)).toEqual(['account_purge']);
  alerts.purgeSucceeded(120 * minute);
  expect(alerts.active(121 * minute)).toEqual([]);
});

it('detects missing scrapes only when monitoring is expected and clears on recovery', () => {
  const alerts = new Alerts(0);
  expect(alerts.active(6 * minute)).toEqual([]);
  alerts.expectScrapes(6 * minute);
  expect(alerts.active(11 * minute)).toEqual(['metrics_missing']);
  alerts.scraped(11 * minute);
  expect(alerts.active(12 * minute)).toEqual([]);
});

it('alerts on slow event setlists without counting offline manifests or exports', () => {
  const alerts = new Alerts(0);
  const route = '/api/v1/events/:eventId/setlist';
  for (let i = 0; i < 100; i++) {
    alerts.record(
      { ...read, route: '/api/v1/events/:eventId/offline-manifest', durationMs: 900 },
      0,
    );
    alerts.record({ ...read, route: route + '/pdf/:source', durationMs: 900 }, 0);
    alerts.record({ ...read, route, durationMs: i < 5 ? 501 : 500 }, 0);
  }
  expect(alerts.active(0)).toEqual([]);
  alerts.record({ ...read, route, durationMs: 501 }, 0);
  expect(alerts.active(0)).toEqual(['slow_reads']);
  expect(alerts.active(10 * minute)).toEqual([]);
});
