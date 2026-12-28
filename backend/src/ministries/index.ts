/** Interface pública do módulo de ministérios. */
export { MinistryAccess } from './application/ministry-access';
// Exposto só para a composição ligar a porta que `identity` declara.
export { PostgresAccountMemberships as AccountMembershipsOfMinistries } from './infrastructure/postgres-account-memberships';
export { MinistriesModule } from './ministries.module';
// A composição da API fornece esta porta a partir da escala (ADR-054).
export { MEMBER_ROSTERS } from './member-rosters.token';
// Exposto só para a composição ligar a porta do relatório de uso (ADR-050).
export { PostgresMinistryActivity as MinistryActivity } from './infrastructure/postgres-ministry-activity';
