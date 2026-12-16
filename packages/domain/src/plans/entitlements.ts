export const PLAN_IDS = ['free', 'premium'] as const;

/** Planos da estrutura freemium do PRD; só o gratuito está em uso (BR47). */
export type PlanId = (typeof PLAN_IDS)[number];

/** Benefícios propostos no PRD; limites e preços ainda não foram decididos. */
export const ENTITLEMENTS = [
  'core_journey',
  'public_catalog',
  'liturgy',
  'offline',
  'export',
  'auto_scroll',
  'advanced_organization',
  'personalization',
] as const;

export type Entitlement = (typeof ENTITLEMENTS)[number];

/** O plano da conta e o que ele libera, como o servidor responde (RF24). */
export interface AccountEntitlements {
  readonly planId: PlanId;
  readonly entitlements: readonly Entitlement[];
}

export interface Plan {
  readonly id: PlanId;
  readonly name: string;
  readonly entitlements: readonly Entitlement[];
}

/**
 * O que cada plano libera. Sem decisão comercial, nenhum recurso é restrito: todo plano libera
 * todos os direitos, e o que hoje vale para todos continua valendo (BR14, BR47).
 */
export function entitlementsOf(planId: PlanId): AccountEntitlements {
  return { planId, entitlements: ENTITLEMENTS };
}
