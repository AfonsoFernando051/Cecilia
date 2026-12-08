/**
 * Quem cuida dos vínculos de uma conta com ministérios. `identity` não pode importar
 * `ministries`, que depende dele: a composição da API liga este token (ADR-022).
 */
export const ACCOUNT_MEMBERSHIPS = Symbol('AccountMemberships');
export const SPACE_CONTENTS = Symbol('SpaceContents');
