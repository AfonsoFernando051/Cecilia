import 'reflect-metadata';
import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import type { INestApplication, NestApplicationOptions } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AccountMembershipsModule } from './account-memberships.module';
import { CatalogModule } from './catalog';
import { CatalogLinksModule } from './catalog-links';
import { SongImportModule } from './song-import';
import { RuntimeConfigModule } from './config';
import type { ApplicationConfig } from './config';
import { DatabaseModule } from './database/database';
import { EntitlementsModule } from './entitlements';
import { EventOccurrencesModule } from './event-occurrences.module';
import { MemberRostersModule } from './member-rosters.module';
import { EventsModule } from './events';
import { HealthController } from './health';
import { clientAddressFrom, IdentityModule } from './identity';
import { ApplicationErrorFilter } from './kernel/api/application-error-filter';
import { protectiveHeaders } from './kernel/api/response-headers';
import { LiturgyModule } from './liturgy';
import { ManualModule } from './manual';
import { MinistriesModule } from './ministries';
import { ModerationModule } from './moderation';
import { NotificationsModule } from './notifications';
import { MomentTemplatesModule } from './moment-templates';
import { PlaylistsModule } from './playlists';
import { Metrics, ObservabilityModule, requestLogging, writeRequestLog } from './observability';
import type { RequestLog } from './observability';
import { RostersModule } from './rosters';
import { SetlistsModule } from './setlists';
import { SongNotesModule } from './song-notes';
import { SyncModule } from './sync';
import { UsageModule } from './usage';

export async function createApp(
  config: ApplicationConfig,
  options: NestApplicationOptions = {},
  requestLog: RequestLog = writeRequestLog,
): Promise<INestApplication> {
  @Module({
    imports: [
      RuntimeConfigModule.register(config),
      ObservabilityModule,
      DatabaseModule,
      IdentityModule,
      MinistriesModule,
      AccountMembershipsModule,
      EventsModule,
      CatalogModule,
      ModerationModule,
      CatalogLinksModule,
      SongImportModule,
      SetlistsModule,
      RostersModule,
      EventOccurrencesModule,
      MemberRostersModule,
      MomentTemplatesModule,
      PlaylistsModule,
      SongNotesModule,
      SyncModule,
      LiturgyModule,
      ManualModule,
      NotificationsModule,
      EntitlementsModule,
      UsageModule,
    ],
    controllers: [HealthController],
  })
  class AppModule {}

  const app = await NestFactory.create(AppModule, options);
  app.setGlobalPrefix('api/v1');
  app.getHttpAdapter().getInstance().disable('x-powered-by');
  if (config.trustedProxies) {
    app.getHttpAdapter().getInstance().set('trust proxy', config.trustedProxies);
  }
  if (config.clientIpHeader) app.use(clientAddressFrom(config.clientIpHeader));
  // Antes das rotas: também registra recusas de autenticação e caminhos inexistentes.
  const metrics = app.get(Metrics);
  app.use(
    requestLogging((entry) => {
      metrics.observe(entry);
      requestLog(entry);
    }),
  );
  app.use(protectiveHeaders);
  app.useGlobalPipes(new StandardSchemaValidationPipe({ maxErrorMessagesLength: 512 }));
  // Recusas dos casos de uso viram respostas HTTP só aqui, na borda (ADR-018).
  app.useGlobalFilters(new ApplicationErrorFilter(app.getHttpAdapter()));
  return app;
}
