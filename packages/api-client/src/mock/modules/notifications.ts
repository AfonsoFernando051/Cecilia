import { DEFAULT_NOTIFICATION_PREFERENCES } from '@missa/domain';
import { ApiError } from '../../errors';
import type { NotificationsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

/**
 * Na demonstração as preferências ficam na memória, e não há serviço de push: nenhum aparelho
 * pode ser ativado, como num servidor sem a configuração do FCM.
 */
export function createNotificationsApi(ctx: MockContext): NotificationsApi {
  return {
    async preferences() {
      await ctx.simulate();
      const user = ctx.requireUser();
      return copy(
        ctx.db().notificationPreferences.get(user.id) ?? DEFAULT_NOTIFICATION_PREFERENCES,
      );
    },
    async changePreferences(preferences) {
      await ctx.simulate();
      const user = ctx.requireUser();
      ctx.db().notificationPreferences.set(user.id, copy(preferences));
      return copy(preferences);
    },
    async pushConfig() {
      await ctx.simulate();
      ctx.requireUser();
      return { channels: [], webPushPublicKey: null };
    },
    async subscribeDevice() {
      await ctx.simulate();
      ctx.requireUser();
      throw new ApiError('server', 'push-unavailable');
    },
    async renewDevice() {
      await ctx.simulate();
      ctx.requireUser();
      return false;
    },
    async deviceStatus() {
      await ctx.simulate();
      ctx.requireUser();
      return { active: false, expired: false };
    },
    async unsubscribeDevice() {
      await ctx.simulate();
      ctx.requireUser();
    },
  };
}
