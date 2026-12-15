import type { Metrics } from './metrics';
import type { RequestLogEntry } from './request-log';

/** Exportação opcional e limitada. Nenhum acesso ao corpo ou aos cabeçalhos HTTP. */
export class Loki {
  private readonly pending: { priority: boolean; value: [string, string] }[] = [];
  private sending = false;

  static fromEnvironment(env: NodeJS.ProcessEnv, metrics: Metrics) {
    const { LOKI_URL: url, LOKI_USER: user, LOKI_TOKEN: token } = env;
    if (!url && !user && !token) return undefined;
    if (
      !url ||
      !user ||
      !token ||
      !/^https:\/\/logs-[a-z0-9-]+\.grafana\.net\/loki\/api\/v1\/push$/.test(url) ||
      !/^\d+$/.test(user)
    )
      throw new Error('Invalid Loki configuration');
    return new Loki(url, user, token, metrics);
  }

  constructor(
    private readonly url: string,
    private readonly user: string,
    private readonly token: string,
    private readonly metrics: Metrics,
    private readonly send: typeof fetch = fetch,
  ) {}

  enqueue({ requestId, method, route, status, durationMs, level, aborted }: RequestLogEntry) {
    if (route.startsWith('/api/v1/health')) return;
    const priority = level === 'error' || !!aborted;
    if (this.pending.length >= 100) {
      this.metrics.drop(1);
      const index = priority ? this.pending.findIndex((item) => !item.priority) : -1;
      if (index < 0) return;
      this.pending.splice(index, 1);
    }
    const line = JSON.stringify({
      requestId,
      method,
      route,
      status,
      durationMs,
      level,
      outcome: aborted ? 'aborted' : 'completed',
    });
    this.pending.push({ priority, value: [String(Date.now()) + '000000', line] });
  }

  async flush() {
    if (this.sending || !this.pending.length) return;
    this.sending = true;
    const values = this.pending.splice(0).map((item) => item.value);
    try {
      const response = await this.send(this.url, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Basic ' + Buffer.from(this.user + ':' + this.token).toString('base64'),
        },
        body: JSON.stringify({ streams: [{ stream: { service: 'cecilia-api' }, values }] }),
      });
      await response.body?.cancel();
      if (!response.ok) this.metrics.drop(values.length);
    } catch {
      this.metrics.drop(values.length);
    } finally {
      this.sending = false;
    }
  }
}
