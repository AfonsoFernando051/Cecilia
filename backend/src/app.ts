import 'reflect-metadata';
import { Controller, Get, Module, StandardSchemaValidationPipe } from '@nestjs/common';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { CatalogModule } from './catalog';
import { RuntimeConfigModule } from './config';
import type { ApplicationConfig } from './config';
import { EventsModule } from './events';
import { IdentityModule, Public } from './identity';
import { MinistriesModule } from './ministries';
import { ModerationModule } from './moderation';
import { SetlistsModule } from './setlists';
import { SyncModule } from './sync';

@Controller('health')
@Public(true)
class HealthController {
  @Get()
  liveness() {
    return { status: 'ok' };
  }
}

export async function createApp(
  config: ApplicationConfig,
  options: NestApplicationOptions = {},
): Promise<INestApplication> {
  @Module({
    imports: [
      RuntimeConfigModule.register(config),
      IdentityModule,
      MinistriesModule,
      EventsModule,
      CatalogModule,
      ModerationModule,
      SetlistsModule,
      SyncModule,
    ],
    controllers: [HealthController],
  })
  class AppModule {}

  const app = await NestFactory.create(AppModule, options);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new StandardSchemaValidationPipe({ maxErrorMessagesLength: 512 }));
  return app;
}
