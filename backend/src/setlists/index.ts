/** Interface pública do módulo de repertórios. */
export { Setlists } from './application/setlists';
export { SetlistsOfSpace } from './application/setlists-of-space';
export { SetlistShares } from './application/setlist-shares';
// Exposto só para a composição ligar a porta da transformação do ensaio (ADR-059).
export { RehearsalSetlists } from './application/rehearsal-setlists';
// Exposto só para a composição ligar a porta das repetições (ADR-043).
export { PostgresOccurrenceSetlists as OccurrenceSetlists } from './infrastructure/postgres-occurrence-setlists';
export { SetlistsModule } from './setlists.module';
// Exposto só para a composição ligar a porta do relatório de uso (ADR-050).
export { PostgresSetlistActivity as SetlistActivity } from './infrastructure/postgres-setlist-activity';
