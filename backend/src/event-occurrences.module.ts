import { Global, Module } from '@nestjs/common';
import { OCCURRENCE_ROSTERS, OCCURRENCE_SETLISTS } from './events';
import { OccurrenceRosters, RostersModule } from './rosters';
import { OccurrenceSetlists, SetlistsModule } from './setlists';

/**
 * Liga as portas das repetições aos módulos de repertórios (ADR-043) e da escala (ADR-054), que
 * importam o de eventos: sem ciclo entre eles.
 */
@Global()
@Module({
  imports: [SetlistsModule, RostersModule],
  providers: [
    { provide: OCCURRENCE_SETLISTS, useExisting: OccurrenceSetlists },
    { provide: OCCURRENCE_ROSTERS, useExisting: OccurrenceRosters },
  ],
  exports: [OCCURRENCE_SETLISTS, OCCURRENCE_ROSTERS],
})
export class EventOccurrencesModule {}
