import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { Events, EventsModule } from '../events';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { KernelModule } from '../kernel/kernel.module';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { Metrics, ObservabilityModule } from '../observability';
import { RostersController } from './api/rosters.controller';
import { Rosters } from './application/rosters';
import { PostgresOccurrenceRosters } from './infrastructure/postgres-occurrence-rosters';
import { PostgresRosters } from './infrastructure/postgres-rosters';
import { ReasonPurgeSchedule } from './infrastructure/reason-purge-schedule';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [ObservabilityModule, DatabaseModule, KernelModule, EventsModule, MinistriesModule],
  controllers: [RostersController],
  providers: [
    PostgresRosters,
    PostgresOccurrenceRosters,
    {
      provide: Rosters,
      inject: [PostgresRosters, Events, MinistryAccess, Database, SystemClock],
      useFactory: (
        rosters: PostgresRosters,
        events: Events,
        ministries: MinistryAccess,
        transactions: Database,
        clock: SystemClock,
      ) => new Rosters({ rosters, events, ministries, transactions, clock }),
    },
    {
      provide: ReasonPurgeSchedule,
      inject: [Rosters, Metrics],
      useFactory: (rosters: Rosters, metrics: Metrics) => new ReasonPurgeSchedule(rosters, metrics),
    },
  ],
  exports: [Rosters, PostgresOccurrenceRosters],
})
export class RostersModule {}
