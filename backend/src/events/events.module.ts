import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { EventsController } from './api/events.controller';
import { Events } from './application/events';
import { PostgresEvents } from './infrastructure/postgres-events';
import { PostgresEventsOfSpace } from './infrastructure/postgres-events-of-space';
import { PostgresLocations } from './infrastructure/postgres-locations';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, MinistriesModule],
  controllers: [EventsController],
  providers: [
    PostgresEvents,
    PostgresLocations,
    PostgresEventsOfSpace,
    {
      provide: Events,
      inject: [PostgresEvents, PostgresLocations, MinistryAccess, Database],
      useFactory: (
        events: PostgresEvents,
        locations: PostgresLocations,
        access: MinistryAccess,
        transactions: Database,
      ) => new Events({ events, locations, access, transactions }),
    },
  ],
  exports: [Events, PostgresEventsOfSpace],
})
export class EventsModule {}
