import { Module } from '@nestjs/common';
import { Database, DatabaseModule } from '../database/database';
import { MinistriesModule, MinistryAccess } from '../ministries';
import { Metrics, ObservabilityModule } from '../observability';
import { EventGuestsController } from './api/event-guests.controller';
import { EventInvitationsController } from './api/event-invitations.controller';
import { EventsController } from './api/events.controller';
import { RecurrencesController } from './api/recurrences.controller';
import { EventGuests } from './application/event-guests';
import { Events } from './application/events';
import type {
  EventRosters,
  OccurrenceRosters,
  OccurrenceSetlists,
  RehearsalSetlists,
} from './application/ports';
import { EventRecurrences } from './application/recurrences';
import { KernelModule } from '../kernel/kernel.module';
import { SystemClock } from '../kernel/infrastructure/system-clock';
import {
  OCCURRENCE_ROSTERS,
  OCCURRENCE_SETLISTS,
  REHEARSAL_SETLISTS,
} from './occurrence-setlists.token';
import { PostgresEventActivity } from './infrastructure/postgres-event-activity';
import { PostgresEventGuests } from './infrastructure/postgres-event-guests';
import { PostgresEvents } from './infrastructure/postgres-events';
import { PostgresEventsOfSpace } from './infrastructure/postgres-events-of-space';
import { PostgresLocations } from './infrastructure/postgres-locations';
import { PostgresOccurrences } from './infrastructure/postgres-occurrences';
import { PostgresRecurrences } from './infrastructure/postgres-recurrences';
import { RandomGuestCodes } from './infrastructure/random-guest-codes';
import { RecurrenceSchedule } from './infrastructure/recurrence-schedule';

/** Composição do módulo: liga as portas da aplicação aos adaptadores (ADR-018). */
@Module({
  imports: [DatabaseModule, KernelModule, MinistriesModule, ObservabilityModule],
  controllers: [
    EventsController,
    RecurrencesController,
    EventGuestsController,
    EventInvitationsController,
  ],
  providers: [
    PostgresEvents,
    PostgresEventGuests,
    RandomGuestCodes,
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
        // Fornecido pela composição da API, a partir dos repertórios (ADR-059).
        REHEARSAL_SETLISTS,
        PostgresEventGuests,
        MinistryAccess,
        Database,
        SystemClock,
      ],
      useFactory: (
        events: PostgresEvents,
        locations: PostgresLocations,
        rosters: EventRosters,
        setlists: RehearsalSetlists,
        guests: PostgresEventGuests,
        access: MinistryAccess,
        transactions: Database,
        clock: SystemClock,
      ) =>
        new Events({ events, locations, rosters, setlists, guests, access, transactions, clock }),
    },
    {
      provide: EventGuests,
      inject: [
        PostgresEventGuests,
        PostgresEvents,
        MinistryAccess,
        RandomGuestCodes,
        Database,
        SystemClock,
      ],
      useFactory: (
        guests: PostgresEventGuests,
        events: PostgresEvents,
        access: MinistryAccess,
        codes: RandomGuestCodes,
        transactions: Database,
        clock: SystemClock,
      ) => new EventGuests({ guests, events, access, hosts: access, codes, transactions, clock }),
    },
    {
      provide: EventRecurrences,
      inject: [
        PostgresRecurrences,
        PostgresOccurrences,
        // Fornecidos pela composição da API, a partir dos repertórios (ADR-043) e da escala (ADR-054).
        OCCURRENCE_SETLISTS,
        OCCURRENCE_ROSTERS,
        PostgresEventGuests,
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
        guests: PostgresEventGuests,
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
          guests,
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
  exports: [Events, EventGuests, PostgresEventsOfSpace, PostgresEventActivity],
})
export class EventsModule {}
