/** Interface pública do módulo de ministérios. */
export { MinistryAccess } from './application/ministry-access';
// Exposto só para a composição ligar a porta que `identity` declara.
export { PostgresAccountMemberships as AccountMembershipsOfMinistries } from './infrastructure/postgres-account-memberships';
export { MinistriesModule } from './ministries.module';
