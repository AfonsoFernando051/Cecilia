import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { Metrics, ObservabilityModule } from '../observability';
import { EventsController } from './api/events.controller';
import { RecurrencesController } from './api/recurrences.controller';
import { Events } from './application/events';
import type { EventRosters, OccurrenceRosters, OccurrenceSetlists } from './application/ports';
import { EventRecurrences } from './application/recurrences';
import { KernelModule } from '../kernel/kernel.module';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import { OCCURRENCE_ROSTERS, OCCURRENCE_SETLISTS } from './occurrence-setlists.token';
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
      inject: [
        PostgresEvents,
        PostgresLocations,
        // Fornecido pela composição da API, a partir da escala (ADR-054).
        OCCURRENCE_ROSTERS,
        MinistryAccess,
        Database,
        SystemClock,
      ],
      useFactory: (
        events: PostgresEvents,
        locations: PostgresLocations,
        rosters: EventRosters,
        access: MinistryAccess,
        transactions: Database,
        clock: SystemClock,
      ) => new Events({ events, locations, rosters, access, transactions, clock }),
    },
    {
      provide: EventRecurrences,
      inject: [
        PostgresRecurrences,
        PostgresOccurrences,
        // Fornecidos pela composição da API, a partir dos repertórios (ADR-043) e da escala (ADR-054).
        OCCURRENCE_SETLISTS,
        OCCURRENCE_ROSTERS,
        PostgresLocations,
        MinistryAccess,
        Database,
        SystemClock,
      ],
      useFactory: (
        recurrences: PostgresRecurrences,
        occurrences: PostgresOccurrences,
        setlists: OccurrenceSetlists,
        rosters: OccurrenceRosters,
        locations: PostgresLocations,
        access: MinistryAccess,
        transactions: Database,
        clock: SystemClock,
      ) =>
        new EventRecurrences({
          recurrences,
          occurrences,
          setlists,
          rosters,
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
