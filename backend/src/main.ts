import { Logger } from '@nestjs/common';
import { createApp } from './app';
import { readEnvironment } from './config';
import { Metrics, Loki, listenForMetrics, writeRequestLog } from './observability';

async function main() {
  const environment = readEnvironment(process.env);
  let loki: Loki | undefined;
  const app = await createApp(environment, { abortOnError: false }, (entry) => {
    writeRequestLog(entry);
    loki?.enqueue(entry);
  });
  app.enableShutdownHooks();
  const metrics = app.get(Metrics);
  try {
    loki = Loki.fromEnvironment(process.env, metrics);
  } catch {
    Logger.error('Loki disabled: invalid configuration', 'Observability');
  }
  await app.listen(environment.port, environment.host);
  const http = app.getHttpServer();
  if (loki) {
    const timer = setInterval(() => void loki?.flush(), 60000);
    timer.unref();
    http.once('close', () => clearInterval(timer));
  }
  if (process.env.METRICS_PORT) {
    if (process.env.FLY_APP_NAME) metrics.expectScrapes();
    try {
      const port = Number(process.env.METRICS_PORT);
      if (!Number.isInteger(port) || port < 1 || port > 65535)
        throw new Error('Invalid metrics port');
      const listener = await listenForMetrics(
        metrics,
        port,
        process.env.FLY_APP_NAME ? '::' : '127.0.0.1',
      );
      http.once('close', () => listener.close());
    } catch {
      Logger.error('Metrics listener unavailable', 'Observability');
    }
  }
}

main().catch(() => {
  Logger.error('Backend startup failed', 'Bootstrap');
  process.exitCode = 1;
});
