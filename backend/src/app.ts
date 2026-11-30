import 'reflect-metadata';
import { Controller, Get, Module, StandardSchemaValidationPipe } from '@nestjs/common';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { RuntimeConfigModule } from './config';
import type { ApplicationConfig } from './config';
import { IdentityModule, Public } from './identity';
import { MinistriesModule } from './ministries/ministries.module';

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
    imports: [RuntimeConfigModule.register(config), IdentityModule, MinistriesModule],
    controllers: [HealthController],
  })
  class AppModule {}

  const app = await NestFactory.create(AppModule, options);
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new StandardSchemaValidationPipe({ maxErrorMessagesLength: 512 }));
  return app;
}
