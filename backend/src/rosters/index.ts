/** Interface pública do módulo da escala. */
export { Rosters } from './application/rosters';
// Exposto só para a composição ligar a porta das repetições (ADR-054).
export { PostgresOccurrenceRosters as OccurrenceRosters } from './infrastructure/postgres-occurrence-rosters';
export { RostersModule } from './rosters.module';
