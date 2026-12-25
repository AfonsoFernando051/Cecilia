/** Interface pública do módulo de eventos. */
export { Events } from './application/events';
// Exposto só para a composição apagar um espaço pessoal (ADR-028).
export { PostgresEventsOfSpace as EventsOfSpace } from './infrastructure/postgres-events-of-space';
export { EventsModule } from './events.module';
// A composição da API fornece esta porta a partir do módulo de repertórios (ADR-043).
export { OCCURRENCE_SETLISTS } from './occurrence-setlists.token';
// Exposto só para a composição ligar a porta do relatório de uso (ADR-050).
export { PostgresEventActivity as EventActivity } from './infrastructure/postgres-event-activity';
