'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useApi, usePushDevice } from '../platform/services';
import { useSession } from '../session/session';

/**
 * Ao abrir o app com uma conta, confere o aparelho ativado nesta sessão (BR45): manda de novo o
 * token, que o sistema pode ter trocado, ou desativa o aparelho se a permissão foi retirada nas
 * configurações. Nunca pede a permissão. Sem rede, fica para a próxima abertura.
 */
export function useDeviceReminderRenewal(): void {
  const api = useApi();
  const device = usePushDevice();
  const queryClient = useQueryClient();
  const userId = useSession().user?.id ?? null;

  useEffect(() => {
    if (!device || !userId) return;
    let current = true;
    const renew = async () => {
      if (!(await api.notifications.deviceActive())) return;
      // Sem o token desta vez (o serviço do sistema fora do ar), fica para a próxima abertura.
      const token = await device.currentToken().catch(() => undefined);
      if (!current || token === undefined) return;
      if (token) {
        await api.notifications.subscribeDevice({ platform: device.platform, token });
        return;
      }
      await api.notifications.unsubscribeDevice();
      await queryClient.invalidateQueries({ queryKey: queryKeys.pushDevice });
    };
    renew().catch((caught: unknown) => {
      if (!isApiError(caught)) throw caught;
    });
    return () => {
      current = false;
    };
  }, [api, device, userId, queryClient]);
}
