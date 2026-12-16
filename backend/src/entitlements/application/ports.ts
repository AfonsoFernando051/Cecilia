import type { PlanId } from '@missa/domain';

/**
 * De onde vem o plano de cada conta. Hoje ninguém tem assinatura (DEM-022); quando houver
 * cobrança, o adaptador passa a ler a assinatura sem mudar o caso de uso (ADR-046).
 */
export interface AccountPlans {
  planOf(userId: string): Promise<PlanId>;
}
