import { Global, Module } from '@nestjs/common';
import { OCCURRENCE_SETLISTS } from './events';
import { OccurrenceSetlists, SetlistsModule } from './setlists';

/**
 * Liga a porta das repetições ao módulo de repertórios, que importa o de eventos: sem ciclo entre
 * os dois (ADR-043).
 */
@Global()
@Module({
  imports: [SetlistsModule],
  providers: [{ provide: OCCURRENCE_SETLISTS, useExisting: OccurrenceSetlists }],
  exports: [OCCURRENCE_SETLISTS],
})
export class EventOccurrencesModule {}
