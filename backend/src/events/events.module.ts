import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { Metrics, ObservabilityModule } from '../observability';
import { EventsController } from './api/events.controller';
import { RecurrencesController } from './api/recurrences.controller';
import { Events } from './application/events';
import type { OccurrenceSetlists } from './application/ports';
import { EventRecurrences } from './application/recurrences';
import { KernelModule } from '../kernel/kernel.module';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { OCCURRENCE_SETLISTS } from './occurrence-setlists.token';
import { PostgresEventActivity } from './infrastructure/postgres-event-activity';
import { PostgresEvents } from './infrastructure/postgres-events';
import { PostgresEventsOfSpace } from './infrastructure/postgres-events-of-space';
import { PostgresLocations } from './infrastructure/postgres-locations';
import { PostgresOccurrences } from './infrastructure/postgres-occurrences';
import { PostgresRecurrences } from './infrastructure/postgres-recurrences';
import { RecurrenceSchedule } from './infrastructure/recurrence-schedule';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, MinistriesModule, ObservabilityModule],
  controllers: [EventsController, RecurrencesController],
  providers: [
    PostgresEvents,
    PostgresLocations,
    PostgresEventsOfSpace,
    PostgresEventActivity,
    PostgresRecurrences,
    PostgresOccurrences,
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
    {
      provide: EventRecurrences,
      inject: [
        PostgresRecurrences,
        PostgresOccurrences,
        // Fornecido pela composição da API, a partir do módulo de repertórios (ADR-043).
        OCCURRENCE_SETLISTS,
        PostgresLocations,
        MinistryAccess,
        Database,
        SystemClock,
      ],
      useFactory: (
        recurrences: PostgresRecurrences,
        occurrences: PostgresOccurrences,
        setlists: OccurrenceSetlists,
        locations: PostgresLocations,
        access: MinistryAccess,
        transactions: Database,
        clock: SystemClock,
      ) =>
        new EventRecurrences({
          recurrences,
          occurrences,
          setlists,
          locations,
          access,
          transactions,
          clock,
        }),
    },
    {
      provide: RecurrenceSchedule,
      inject: [EventRecurrences, Metrics],
      useFactory: (recurrences: EventRecurrences, metrics: Metrics) =>
        new RecurrenceSchedule(recurrences, metrics),
    },
  ],
  exports: [Events, PostgresEventsOfSpace, PostgresEventActivity],
})
export class EventsModule {}
