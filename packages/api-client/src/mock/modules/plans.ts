import { entitlementsOf } from '@missa/domain';
import type { PlansApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

/** Planos sem cobrança (RF24): responde como o servidor, pela mesma regra do domínio (BR47). */
export function createPlansApi(ctx: MockContext): PlansApi {
  return {
    async list() {
      await ctx.simulate();
      ctx.requireUser();
      return copy([...ctx.db().plans]);
    },
    async mine() {
      await ctx.simulate();
      ctx.requireUser();
      return entitlementsOf('free');
    },
  };
}
