/** Interface pública do módulo de identidade. */
export { ACCOUNT_MEMBERSHIPS, SPACE_CONTENTS } from './account-memberships.token';
export { AdminsOnly, CurrentUser, ModeratorsOnly, Public } from './api/auth-guard';
export { clientAddressFrom } from './api/client-address';
export type { AccountMemberships, MinistryOfAccount, SpaceContent } from './application/ports';
export { AccountDirectory } from './application/account-directory';
export { IdentityModule } from './identity.module';
