import type { Plan } from '@missa/domain';

/** Estrutura proposta no PRD. Preços, limites e cobrança não foram decididos. */
export const planFixtures: readonly Plan[] = [
  {
    id: 'free',
    name: 'Gratuito',
    entitlements: ['core_journey', 'public_catalog', 'liturgy', 'offline'],
  },
  {
    id: 'premium',
    name: 'Premium (proposta)',
    entitlements: [
      'core_journey',
      'public_catalog',
      'liturgy',
      'offline',
      'export',
      'auto_scroll',
      'advanced_organization',
      'personalization',
    ],
  },
];
