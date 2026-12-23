import type { PlanId } from '@missa/domain';
import type { AccountPlans } from '../application/ports';

/**
 * A fonte do plano enquanto não há cobrança (DEM-022): nenhuma conta tem assinatura, então toda
 * conta está no gratuito. Sem tabela, porque a resposta é a mesma para todos (ADR-046).
 */
export class FreePlanForEveryAccount implements AccountPlans {
  async planOf(): Promise<PlanId> {
    return 'free';
  }
}
