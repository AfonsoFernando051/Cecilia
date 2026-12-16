import { ENTITLEMENTS, PLAN_IDS, type AccountEntitlements, type Entitlement } from '@missa/domain';
import { ApiError } from '../errors';
import type { PlansApi } from '../ports';
import { requester, type Send } from './http';
import { listOf, oneOf, record } from './responses';

const known = (value: unknown): value is Entitlement =>
  ENTITLEMENTS.some((entitlement) => entitlement === value);

/**
 * Confere o plano. Direito que esta versão ainda não conhece fica de fora, sem recusar a
 * resposta: o servidor pode ganhar direitos novos antes de o app ser atualizado.
 */
function parseEntitlements(value: unknown): AccountEntitlements {
  const { planId, entitlements } = record(value);
  return {
    planId: oneOf(PLAN_IDS, planId),
    entitlements: listOf((item) => item)(entitlements).filter(known),
  };
}

/** O plano da conta no modo real, decidido pelo servidor (RF24, ADR-046). */
export function createHttpPlansApi(send: Send): PlansApi {
  const request = requester(send);
  return {
    list: async () => {
      throw new ApiError('unavailable');
    },
    mine: () => request('/me/entitlements', parseEntitlements),
  };
}
