import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { EventsController } from './api/events.controller';
import { Events } from './application/events';
import { KernelModule } from '../kernel/kernel.module';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { PostgresEvents } from './infrastructure/postgres-events';
import { PostgresEventsOfSpace } from './infrastructure/postgres-events-of-space';
import { PostgresLocations } from './infrastructure/postgres-locations';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, MinistriesModule],
  controllers: [EventsController],
  providers: [
    PostgresEvents,
    PostgresLocations,
    PostgresEventsOfSpace,
    {
      provide: Events,
      inject: [PostgresEvents, PostgresLocations, MinistryAccess, Database, SystemClock],
      useFactory: (
        events: PostgresEvents,
        locations: PostgresLocations,
        access: MinistryAccess,
        transactions: Database,
        clock: SystemClock,
      ) => new Events({ events, locations, access, transactions, clock }),
    },
  ],
  exports: [Events, PostgresEventsOfSpace],
})
export class EventsModule {}
