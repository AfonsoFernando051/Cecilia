import { isApiError } from '@missa/api-client';
import { describeError } from '../errors/describe-error';

const DEMO_ACCOUNT_ROLES: Readonly<Record<string, string>> = {
  'user-ana': 'coordenação',
  'user-bruno': 'músico',
  'user-carla': 'vocal e moderação',
};

const hasKind = (error: unknown, ...kinds: string[]) =>
  isApiError(error) && kinds.includes(error.kind);

/** Papel exibido ao lado das contas de demonstração do protótipo. */
export const demoAccountRole = (userId: string): string => DEMO_ACCOUNT_ROLES[userId] ?? '';

export const describeSignInError = (error: unknown): string =>
  hasKind(error, 'unauthorized') ? 'E-mail ou senha inválidos.' : describeError(error).message;

export const describeSignUpError = (error: unknown): string =>
  hasKind(error, 'conflict')
    ? 'Já existe uma conta com este e-mail.'
    : describeError(error).message;

export const describeInvitationError = (error: unknown): string =>
  hasKind(error, 'conflict', 'not_found')
    ? 'Este convite não é válido: ele expirou, foi revogado ou já foi usado. Peça um novo à coordenação.'
    : describeError(error).message;
