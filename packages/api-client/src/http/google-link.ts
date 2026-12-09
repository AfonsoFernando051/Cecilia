import type { SessionApi } from '../ports';
import { expectStatus, type Send } from './http';
import { parseSignInMethods } from './responses';

/** O que a conta faz com o Google depois de entrar, igual para web e aplicativo (ADR-029). */
export function googleLinkRequests(send: Send): Pick<SessionApi, 'signInMethods' | 'linkGoogle'> {
  return {
    async signInMethods() {
      return parseSignInMethods(expectStatus(await send('/me/sign-in-methods'), 200).body);
    },
    async linkGoogle({ idToken, password }) {
      expectStatus(await send('/me/google', { method: 'POST', body: { idToken, password } }), 204);
    },
  };
}
