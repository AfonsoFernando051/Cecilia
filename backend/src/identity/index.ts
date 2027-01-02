/** Interface pública do módulo de identidade. */
export { ACCOUNT_CONTENTS, ACCOUNT_MEMBERSHIPS, SPACE_CONTENTS } from './account-memberships.token';
export {
  AdminsOnly,
  CurrentSession,
  CurrentUser,
  ModeratorsOnly,
  Public,
  SongImportersOnly,
} from './api/auth-guard';
export { clientAddressFrom } from './api/client-address';
export type {
  AccountContent,
  AccountMemberships,
  MinistryOfAccount,
  SpaceContent,
} from './application/ports';
export { AccountDirectory } from './application/account-directory';
export { MAILER } from './mailer.token';
export { IdentityModule } from './identity.module';
// Exposto só para a composição ligar a porta do relatório de uso (ADR-050).
export { PostgresAccountActivity as AccountActivity } from './infrastructure/postgres-account-activity';
