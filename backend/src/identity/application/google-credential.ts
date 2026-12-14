import { ApplicationError } from '../../kernel/application/errors';
import type { GoogleIdentities, GoogleProfile } from './ports';

/**
 * Confere o token do Google apresentado por quem já tem sessão. A recusa é 403, e não 401,
 * porque o app trata 401 como sessão encerrada (ADR-029).
 */
export async function verifyInSession(
  google: GoogleIdentities,
  idToken: string,
): Promise<GoogleProfile> {
  try {
    return await google.verify(idToken);
  } catch (error) {
    if (error instanceof ApplicationError && error.kind === 'unauthenticated') {
      throw new ApplicationError('forbidden', error.code);
    }
    throw error;
  }
}
