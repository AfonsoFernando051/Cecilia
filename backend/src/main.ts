import { Logger } from '@nestjs/common';
import { createApp } from './app';
import { readEnvironment } from './config';

async function main() {
  const environment = readEnvironment(process.env);
  const app = await createApp(environment, { abortOnError: false });
  app.enableShutdownHooks();
  await app.listen(environment.port, environment.host);
}

main().catch((error: unknown) => {
  Logger.error(error instanceof Error ? error.message : 'Backend startup failed', 'Bootstrap');
  process.exitCode = 1;
});
