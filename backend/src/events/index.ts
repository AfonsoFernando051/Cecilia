/** Interface pública do módulo de eventos. */
export { Events } from './application/events';
export { EventGuests } from './application/event-guests';
// Exposto só para a composição apagar um espaço pessoal (ADR-028).
export { PostgresEventsOfSpace as EventsOfSpace } from './infrastructure/postgres-events-of-space';
export { EventsModule } from './events.module';
// A composição da API fornece estas portas a partir dos repertórios (ADR-043) e da escala (ADR-054).
export {
  OCCURRENCE_ROSTERS,
  OCCURRENCE_SETLISTS,
  REHEARSAL_SETLISTS,
} from './occurrence-setlists.token';
// Exposto só para a composição ligar a porta do relatório de uso (ADR-050).
export { PostgresEventActivity as EventActivity } from './infrastructure/postgres-event-activity';
