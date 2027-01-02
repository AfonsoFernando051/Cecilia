import { Metrics, ObservabilityModule } from '../observability';
import { Module } from '@nestjs/common';
import { API_CONFIG } from '../config';
import type { ApplicationConfig } from '../config';
import { CatalogModule, LinkGaps } from '../catalog';
import { DatabaseModule } from '../database/database';
import { RandomIds } from '../kernel/infrastructure/random-ids';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { Moderation, ModerationModule } from '../moderation';
import { LinkFillController } from './api/link-fill.controller';
import { JournaledQueue } from './application/journaled-queue';
import { LinkFill } from './application/link-fill';
import { HttpLinkSearch } from './infrastructure/http-link-search';
import { LinkFillSchedule } from './infrastructure/link-fill-schedule';
import { PostgresLinkFillRequests } from './infrastructure/postgres-link-fill-requests';
import { PostgresSearchJournal } from './infrastructure/postgres-search-journal';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018, ADR-032). */
@Module({
  imports: [ObservabilityModule, DatabaseModule, KernelModule, CatalogModule, ModerationModule],
  controllers: [LinkFillController],
  providers: [
    PostgresSearchJournal,
    PostgresLinkFillRequests,
    {
      provide: LinkFillSchedule,
      inject: [Metrics],
      useFactory: (metrics: Metrics) => new LinkFillSchedule(undefined, metrics),
    },
    {
      provide: HttpLinkSearch,
      inject: [API_CONFIG],
      useFactory: (config: ApplicationConfig) => new HttpLinkSearch(config.linkSearch ?? {}),
    },
    {
      provide: LinkFill,
      inject: [
        LinkGaps,
        PostgresSearchJournal,
        HttpLinkSearch,
        Moderation,
        PostgresLinkFillRequests,
        SystemClock,
        RandomIds,
        LinkFillSchedule,
      ],
      useFactory: (
        gaps: LinkGaps,
        journal: PostgresSearchJournal,
        search: HttpLinkSearch,
        moderation: Moderation,
        requests: PostgresLinkFillRequests,
        clock: SystemClock,
        ids: RandomIds,
        schedule: LinkFillSchedule,
      ) => {
        const fill = new LinkFill({
          queue: new JournaledQueue(gaps, journal),
          journal,
          search,
          filler: {
            fill: (actorId, songId, provider, url) =>
              moderation.fillMissingSongLinks(actorId, songId, provider, url),
          },
          requests,
          clock,
          ids,
          rounds: schedule,
        });
        schedule.bind(fill);
        return fill;
      },
    },
  ],
  exports: [HttpLinkSearch],
})
export class CatalogLinksModule {}
