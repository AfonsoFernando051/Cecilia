import type { RequestLogEntry } from './request-log';

type Sample = Pick<RequestLogEntry, 'status' | 'route' | 'method' | 'durationMs' | 'aborted'>;
type Minute = { time: number; total: number; errors: number; reads: number; slow: number };
const MINUTE = 60000;
const COMMON_READS = new Set([
  '/api/v1/songs',
  '/api/v1/artists',
  '/api/v1/ministries',
  '/api/v1/playlists',
  '/api/v1/events/:eventId/setlist',
]);

/** Janela por processo com no máximo dez grupos de contadores, sem dados de requisições. */
export class Alerts {
  private readonly minutes = new Map<number, Minute>();
  private lastScrape?: number;
  expectScrapes(now: number) {
    this.lastScrape = now;
  }
  scraped(now: number) {
    if (this.lastScrape !== undefined) this.lastScrape = now;
  }

  constructor(private lastPurge = Date.now()) {}

  purgeSucceeded(now: number) {
    this.lastPurge = now;
  }

  record(sample: Sample, now: number) {
    if (sample.aborted || sample.route.startsWith('/api/v1/health')) return;
    const time = Math.floor(now / MINUTE);
    const key = time % 10;
    let minute = this.minutes.get(key);
    if (minute?.time !== time) {
      minute = { time, total: 0, errors: 0, reads: 0, slow: 0 };
      this.minutes.set(key, minute);
    }
    minute.total++;
    if (sample.status >= 500) minute.errors++;
    if (
      sample.method === 'GET' &&
      COMMON_READS.has(sample.route) &&
      sample.status >= 200 &&
      sample.status < 300
    ) {
      minute.reads++;
      if (sample.durationMs > 500) minute.slow++;
    }
  }

  active(now: number) {
    let total = 0,
      errors = 0,
      reads = 0,
      slow = 0;
    for (const minute of this.minutes.values()) {
      const age = Math.floor(now / MINUTE) - minute.time;
      if (age < 0 || age >= 10) continue;
      if (age < 5) {
        total += minute.total;
        errors += minute.errors;
      }
      reads += minute.reads;
      slow += minute.slow;
    }
    const alerts: string[] = [];
    if (total >= 100 && errors * 20 >= total) alerts.push('http_5xx');
    if (reads >= 100 && slow * 20 > reads) alerts.push('slow_reads');
    if (now - this.lastPurge >= 120 * MINUTE) alerts.push('account_purge');
    if (this.lastScrape !== undefined && now - this.lastScrape >= 5 * MINUTE)
      alerts.push('metrics_missing');
    return alerts;
  }
}
