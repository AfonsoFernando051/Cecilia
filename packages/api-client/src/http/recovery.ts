import type { SessionApi } from '../ports';
import { expectStatus, type Send } from './http';

/** Recuperação de senha: não usa sessão, então é igual para web e aplicativo. */
export function recoveryRequests(
  send: Send,
): Pick<SessionApi, 'requestPasswordReset' | 'resetPassword'> {
  return {
    async requestPasswordReset(email) {
      const reply = await send('/auth/password-reset', { method: 'POST', body: { email } });
      expectStatus(reply, 202);
    },
    async resetPassword(token, password) {
      const reply = await send('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token, password },
      });
      expectStatus(reply, 204);
    },
  };
}
