import type { SessionApi } from '../ports';
import { expectStatus, type Send } from './http';
import { parseSignInMethods } from './responses';

/**
 * O que a conta faz com o Google depois de entrar, igual para web e aplicativo: vincular
 * (ADR-029) e, na conta criada por ele, criar a senha (ADR-038).
 */
export function googleLinkRequests(
  send: Send,
): Pick<SessionApi, 'signInMethods' | 'linkGoogle' | 'createPassword'> {
  return {
    async signInMethods() {
      return parseSignInMethods(expectStatus(await send('/me/sign-in-methods'), 200).body);
    },
    async linkGoogle({ idToken, password }) {
      expectStatus(await send('/me/google', { method: 'POST', body: { idToken, password } }), 204);
    },
    async createPassword({ idToken, password }) {
      const body = { idToken, password };
      expectStatus(await send('/me/password', { method: 'POST', body }), 204);
    },
  };
}
