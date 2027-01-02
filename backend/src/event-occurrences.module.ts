import { Global, Module } from '@nestjs/common';
import { OCCURRENCE_ROSTERS, OCCURRENCE_SETLISTS, REHEARSAL_SETLISTS } from './events';
import { OccurrenceRosters, RostersModule } from './rosters';
import { OccurrenceSetlists, RehearsalSetlists, SetlistsModule } from './setlists';

/**
 * Liga as portas do módulo de eventos aos de repertórios (ADR-043, ADR-059) e da escala (ADR-054),
 * que o importam: sem ciclo entre eles.
 */
@Global()
@Module({
  imports: [SetlistsModule, RostersModule],
  providers: [
    { provide: OCCURRENCE_SETLISTS, useExisting: OccurrenceSetlists },
    { provide: OCCURRENCE_ROSTERS, useExisting: OccurrenceRosters },
    { provide: REHEARSAL_SETLISTS, useExisting: RehearsalSetlists },
  ],
  exports: [OCCURRENCE_SETLISTS, OCCURRENCE_ROSTERS, REHEARSAL_SETLISTS],
})
export class EventOccurrencesModule {}
