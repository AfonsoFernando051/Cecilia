import type { Messages } from '@missa/i18n';
import { isApiError, type ApiError } from '@missa/api-client';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, passwordProblem } from '@missa/domain';
import { describeError } from '../errors/describe-error';
import { IdentityProviderError } from './identity-provider';

const hasKind = (error: unknown, ...kinds: string[]): error is ApiError =>
  isApiError(error) && kinds.includes(error.kind);

/** Nas telas de acesso não há conteúdo baixado a oferecer. */
const describeAccessError = (error: unknown, t: Messages): string =>
  hasKind(error, 'network') ? t.errors.offlineWithoutDownloads : describeError(error, t).message;

/** Papel exibido ao lado das contas de demonstração. */
export function demoAccountRole(userId: string, t: Messages): string {
  const roles: Readonly<Record<string, string>> = t.auth.demoRoles;
  return roles[userId] ?? '';
}

export const describeSignInError = (error: unknown, t: Messages): string =>
  hasKind(error, 'unauthorized') ? t.auth.invalidCredentials : describeAccessError(error, t);

export const describeSignUpError = (error: unknown, t: Messages): string =>
  hasKind(error, 'conflict') ? t.auth.emailTaken : describeAccessError(error, t);

export function describePasswordProblem(password: string, t: Messages): string | null {
  const problem = passwordProblem(password);
  if (problem === 'too-short') return t.auth.passwordTooShort(PASSWORD_MIN_LENGTH);
  if (problem === 'too-long') return t.auth.passwordTooLong(PASSWORD_MAX_LENGTH);
  return null;
}

export interface InvalidPassword {
  readonly password?: string;
  readonly confirmation?: string;
}

/** Senha escolhida e repetida: um problema por vez, no campo em que se corrige. */
export function findPasswordProblem(
  password: string,
  confirmation: string,
  t: Messages,
): InvalidPassword {
  const problem = describePasswordProblem(password, t);
  if (problem) return { password: problem };
  if (confirmation !== password) return { confirmation: t.auth.passwordsDiffer };
  return {};
}

/** Códigos com que a API recusa a entrada com Google (ADR-012). */
const GOOGLE_REFUSALS = [
  'email_in_use',
  'invalid_google_credential',
  'google_sign_in_unavailable',
] as const;

/** Desistir não é erro e não passa por aqui. */
export function describeGoogleSignInError(error: unknown, t: Messages): string {
  if (error instanceof IdentityProviderError) return t.auth.google[error.problem];
  if (!isApiError(error)) return t.auth.google.failed;
  const refusal = GOOGLE_REFUSALS.find((code) => code === error.message);
  return refusal ? t.auth.google[refusal] : describeAccessError(error, t);
}

/** O pedido do link: a conta que não existe e o envio que falhou têm cada um a sua mensagem. */
export function describeRecoveryError(error: unknown, t: Messages): string {
  if (hasKind(error, 'not_found')) return t.auth.accountNotFound;
  if (isApiError(error) && error.message === 'email_delivery_failed') return t.auth.emailNotSent;
  return describeAccessError(error, t);
}

export const describeResetError = (error: unknown, t: Messages): string =>
  isApiError(error) && error.message === 'invalid_reset_token'
    ? t.auth.invalidResetLink
    : describeAccessError(error, t);

/** `left`: a pessoa saiu do ministério depois de o link ser criado (BR13). */
export function describeInvitationError(error: unknown, t: Messages): string {
  if (!hasKind(error, 'conflict', 'not_found')) return describeError(error, t).message;
  return error.message === 'left' ? t.auth.invitationBeforeLeaving : t.auth.invalidInvitation;
}

/** Códigos com que a API recusa o vínculo com o Google (ADR-029) além dos da entrada. */
const LINK_REFUSALS = [
  'google_already_linked',
  'google_already_in_account',
  'invalid_google_credential',
  'google_sign_in_unavailable',
] as const;

/** Desistir não é erro e não passa por aqui. */
export function describeGoogleLinkError(error: unknown, t: Messages): string {
  if (error instanceof IdentityProviderError) return t.auth.google[error.problem];
  if (!isApiError(error)) return t.auth.google.failed;
  if (error.message === 'invalid_password') return t.account.wrongPassword;
  if (error.kind === 'rate_limited') return t.account.tooManyAttempts;
  const refusal = LINK_REFUSALS.find((code) => code === error.message);
  return refusal ? t.auth.google[refusal] : describeAccessError(error, t);
}

/** Recusas que vêm do próprio Google, iguais na entrada, no vínculo e na senha nova. */
const GOOGLE_CREDENTIAL_REFUSALS = [
  'invalid_google_credential',
  'google_sign_in_unavailable',
] as const;

/** Por que a conta criada pelo Google não ganhou a senha (ADR-038). Desistir não passa por aqui. */
export function describePasswordCreationError(error: unknown, t: Messages): string {
  if (error instanceof IdentityProviderError) return t.auth.google[error.problem];
  if (!isApiError(error)) return t.auth.google.failed;
  if (error.kind === 'rate_limited') return t.account.tooManyAttempts;
  if (error.message === 'password_already_set') return t.account.passwordAlreadySet;
  if (error.message === 'other_google_account') return t.account.otherGoogleAccount;
  const refusal = GOOGLE_CREDENTIAL_REFUSALS.find((code) => code === error.message);
  return refusal ? t.auth.google[refusal] : describeAccessError(error, t);
}
