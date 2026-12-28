import { Global, Module } from '@nestjs/common';
import { EventsModule, EventsOfSpace } from './events';
import { MEMBER_ROSTERS } from './ministries';
import { OccurrenceRosters, RostersModule } from './rosters';

/** Liga a porta da escala que os ministérios declaram, sem ciclo entre os módulos (ADR-054). */
@Global()
@Module({
  imports: [EventsModule, RostersModule],
  providers: [
    {
      provide: MEMBER_ROSTERS,
      inject: [EventsOfSpace, OccurrenceRosters],
      useFactory: (events: EventsOfSpace, rosters: OccurrenceRosters) => ({
        discardOf: async (userId: string, ministryId: string) =>
          rosters.discardOf(userId, await events.idsOf(ministryId)),
      }),
    },
  ],
  exports: [MEMBER_ROSTERS],
})
export class MemberRostersModule {}
