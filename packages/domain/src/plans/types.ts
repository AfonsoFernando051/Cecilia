export type PlanId = 'free' | 'premium';

/** Benefícios propostos no PRD; limites e preços ainda não foram decididos. */
export type Entitlement =
  | 'core_journey'
  | 'public_catalog'
  | 'liturgy'
  | 'offline'
  | 'export'
  | 'auto_scroll'
  | 'advanced_organization'
  | 'personalization';

export interface Plan {
  readonly id: PlanId;
  readonly name: string;
  readonly entitlements: readonly Entitlement[];
}
