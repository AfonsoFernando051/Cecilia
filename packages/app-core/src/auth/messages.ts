import { isApiError } from '@missa/api-client';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, passwordProblem } from '@missa/domain';
import { describeError } from '../errors/describe-error';
import { OFFLINE_MESSAGE } from '../errors/use-error-description';

const DEMO_ACCOUNT_ROLES: Readonly<Record<string, string>> = {
  'user-ana': 'coordenação',
  'user-bruno': 'músico',
  'user-carla': 'vocal e moderação',
};

const hasKind = (error: unknown, ...kinds: string[]) =>
  isApiError(error) && kinds.includes(error.kind);

/** Nas telas de acesso não há conteúdo baixado a oferecer. */
const describeAccessError = (error: unknown): string =>
  hasKind(error, 'network') ? OFFLINE_MESSAGE : describeError(error).message;

/** Papel exibido ao lado das contas de demonstração do protótipo. */
export const demoAccountRole = (userId: string): string => DEMO_ACCOUNT_ROLES[userId] ?? '';

export const describeSignInError = (error: unknown): string =>
  hasKind(error, 'unauthorized') ? 'E-mail ou senha inválidos.' : describeAccessError(error);

export const describeSignUpError = (error: unknown): string =>
  hasKind(error, 'conflict') ? 'Já existe uma conta com este e-mail.' : describeAccessError(error);

export function describePasswordProblem(password: string): string | null {
  const problem = passwordProblem(password);
  if (problem === 'too-short') return `Use pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (problem === 'too-long') return `Use no máximo ${PASSWORD_MAX_LENGTH} caracteres.`;
  return null;
}

export const describeResetError = (error: unknown): string =>
  isApiError(error) && error.message === 'invalid_reset_token'
    ? 'Este link não é mais válido. Peça um novo em "Esqueci a senha".'
    : describeAccessError(error);

export const describeInvitationError = (error: unknown): string =>
  hasKind(error, 'conflict', 'not_found')
    ? 'Este convite não é válido: ele expirou, foi revogado ou já foi usado. Peça um novo à coordenação.'
    : describeError(error).message;
