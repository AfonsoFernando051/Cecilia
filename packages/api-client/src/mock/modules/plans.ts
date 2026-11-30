import type { PlansApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

/** Planos modelados sem cobrança real (RF24); todo usuário está no gratuito. */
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
      return { planId: 'free' };
    },
  };
}
