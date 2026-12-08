/** Interface pública do módulo de eventos. */
export { Events } from './application/events';
// Exposto só para a composição apagar um espaço pessoal (ADR-028).
export { PostgresEventsOfSpace as EventsOfSpace } from './infrastructure/postgres-events-of-space';
export { EventsModule } from './events.module';
