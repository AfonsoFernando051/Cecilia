import { Alerts } from './alerts';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { RequestLogEntry } from './request-log';

const bounds = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, Infinity];
type Task =
  | 'account_purge'
  | 'event_recurrences'
  | 'link_fill'
  | 'push_reminders'
  | 'roster_notices'
  | 'roster_reason_purge'
  | 'signup_digest'
  | 'signup_notices';
type PushChannel = 'android' | 'ios' | 'web';
type ReminderKind =
  | 'setlist'
  | 'start'
  | 'roster-assigned'
  | 'roster-rescheduled'
  | 'roster-reminder'
  | 'roster-declined'
  | 'signup';
type DeliveryResult = 'sent' | 'gone' | 'failed';
type SubscriptionResult = 'active' | 'refused' | 'unavailable';
type Histogram = { sum: number; count: number; buckets: number[] };

function count(values: Map<string, number>, key: string) {
  values.set(key, (values.get(key) ?? 0) + 1);
}

/** Uma instância por aplicação. Só padrões de rota do Nest e dimensões finitas. */
export class Metrics {
  private readonly requests = new Map<string, number>();
  private readonly durations = new Map<string, Histogram>();
  private readonly jobs = new Map<string, number>();
  private readonly deliveries = new Map<string, number>();
  private readonly subscriptions = new Map<string, number>();
  private readonly expiredSubscriptions = new Map<string, number>();
  private readonly lastSuccess = new Map<Task, number>();
  private dropped = 0;
  private readonly alerts = new Alerts();
  expectScrapes() {
    this.alerts.expectScrapes(Date.now());
  }
  scraped() {
    this.alerts.scraped(Date.now());
  }
  activeAlerts() {
    return this.alerts.active(Date.now());
  }

  observe(entry: RequestLogEntry) {
    this.alerts.record(entry, Date.now());
    const labels = 'method="' + entry.method + '",route="' + entry.route + '"';
    const outcome = entry.aborted ? 'aborted' : 'completed';
    const status = entry.aborted ? 'none' : Math.floor(entry.status / 100) + 'xx';
    count(this.requests, labels + ',status_class="' + status + '",outcome="' + outcome + '"');
    if (entry.aborted) return;
    const key = labels + ',outcome="completed"';
    const histogram = this.durations.get(key) ?? { sum: 0, count: 0, buckets: bounds.map(() => 0) };
    const seconds = entry.durationMs / 1000;
    histogram.sum += seconds;
    histogram.count++;
    bounds.forEach((limit, i) => {
      if (seconds <= limit) histogram.buckets[i] = (histogram.buckets[i] ?? 0) + 1;
    });
    this.durations.set(key, histogram);
  }

  job(task: Task, success: boolean) {
    count(this.jobs, 'task="' + task + '",result="' + (success ? 'success' : 'failure') + '"');
    if (success && task === 'account_purge') this.alerts.purgeSucceeded(Date.now());
    if (success) this.lastSuccess.set(task, Math.floor(Date.now() / 1000));
  }

  /** Um aviso entregue ao serviço de push, ou recusado: só o canal, o tipo e o resultado (BR45). */
  pushDelivery(channel: PushChannel, kind: ReminderKind, result: DeliveryResult) {
    count(this.deliveries, 'channel="' + channel + '",kind="' + kind + '",result="' + result + '"');
  }

  /** Um pedido de inscrição de aparelho: só o canal e o resultado, nunca o token ou o endereço. */
  pushSubscription(channel: PushChannel, result: SubscriptionResult) {
    count(this.subscriptions, 'channel="' + channel + '",result="' + result + '"');
  }

  /** Uma inscrição apagada porque o serviço de push disse que ela não vale mais. */
  pushSubscriptionExpired(channel: PushChannel) {
    count(this.expiredSubscriptions, 'channel="' + channel + '"');
  }

  drop(amount: number) {
    this.dropped += amount;
  }

  render() {
    const lines = ['# TYPE cecilia_http_requests_total counter'];
    for (const [labels, value] of this.requests)
      lines.push('cecilia_http_requests_total{' + labels + '} ' + value);
    const name = 'cecilia_http_duration_seconds';
    lines.push('# TYPE ' + name + ' histogram');
    for (const [labels, h] of this.durations) {
      bounds.forEach((bound, i) =>
        lines.push(
          name +
            '_bucket{' +
            labels +
            ',le="' +
            (bound === Infinity ? '+Inf' : bound) +
            '"} ' +
            h.buckets[i],
        ),
      );
      lines.push(
        name + '_sum{' + labels + '} ' + h.sum,
        name + '_count{' + labels + '} ' + h.count,
      );
    }
    lines.push('# TYPE cecilia_job_runs_total counter');
    for (const [labels, value] of this.jobs)
      lines.push('cecilia_job_runs_total{' + labels + '} ' + value);
    lines.push('# TYPE cecilia_job_last_success_timestamp_seconds gauge');
    for (const [task, value] of this.lastSuccess)
      lines.push('cecilia_job_last_success_timestamp_seconds{task="' + task + '"} ' + value);
    lines.push('# TYPE cecilia_push_deliveries_total counter');
    for (const [labels, value] of this.deliveries)
      lines.push('cecilia_push_deliveries_total{' + labels + '} ' + value);
    lines.push('# TYPE cecilia_push_subscriptions_total counter');
    for (const [labels, value] of this.subscriptions)
      lines.push('cecilia_push_subscriptions_total{' + labels + '} ' + value);
    lines.push('# TYPE cecilia_push_subscriptions_expired_total counter');
    for (const [labels, value] of this.expiredSubscriptions)
      lines.push('cecilia_push_subscriptions_expired_total{' + labels + '} ' + value);
    lines.push(
      '# TYPE cecilia_log_dropped_total counter',
      'cecilia_log_dropped_total ' + this.dropped,
    );
    lines.push('# TYPE cecilia_alert_active gauge');
    const active = this.activeAlerts();
    for (const reason of ['http_5xx', 'slow_reads', 'account_purge', 'metrics_missing'])
      lines.push(
        'cecilia_alert_active{reason="' + reason + '"} ' + Number(active.includes(reason)),
      );
    return lines.join('\n') + '\n';
  }
}

export async function listenForMetrics(metrics: Metrics, port: number, host: string) {
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || req.url !== '/metrics') {
      res.writeHead(404).end();
      return;
    }
    metrics.scraped();
    res
      .writeHead(200, {
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      .end(metrics.render());
  });
  server.listen(port, host);
  await once(server, 'listening');
  return server;
}
