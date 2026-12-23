export const PLAN_IDS = ['free', 'premium'] as const;

/** Planos da estrutura freemium do PRD; só o gratuito está em uso (BR47). */
export type PlanId = (typeof PLAN_IDS)[number];

/**
 * O que um plano pode liberar, só com o que o app já oferece. O PRD propõe ainda organização em
 * escala e personalização, que entram quando houver recurso definido.
 */
export const ENTITLEMENTS = [
  'core_journey',
  'public_catalog',
  'liturgy',
  'offline',
  'export',
  'auto_scroll',
] as const;

export type Entitlement = (typeof ENTITLEMENTS)[number];

/** O plano da conta e o que ele libera, como o servidor responde (RF24). */
export interface AccountEntitlements {
  readonly planId: PlanId;
  readonly entitlements: readonly Entitlement[];
}

/**
 * O que cada plano libera. Sem decisão comercial, nenhum recurso é restrito: todo plano libera
 * todos os direitos, e o que hoje vale para todos continua valendo (BR14, BR47).
 */
export function entitlementsOf(planId: PlanId): AccountEntitlements {
  return { planId, entitlements: ENTITLEMENTS };
}
