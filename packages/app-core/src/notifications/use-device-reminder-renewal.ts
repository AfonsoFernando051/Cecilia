'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useApi, usePushDevice } from '../platform/services';
import { useSession } from '../session/session';
import { reaches } from './use-device-reminders';

/**
 * Ao abrir o app com uma conta, confere o aparelho ou navegador ativado nesta sessão (BR45): manda
 * de novo o endereço dele, que pode ter mudado, ou o desativa se a permissão foi retirada nas
 * configurações. Nunca pede a permissão nem ativa: se a pessoa desativar enquanto isso, o servidor
 * ignora o endereço. Sem rede, fica para a próxima abertura.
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
      const { active, expired } = await api.notifications.deviceStatus();
      if (!active && !expired) return;
      const config = await api.notifications.pushConfig();
      if (!reaches(config, device)) return;
      // Sem o endereço desta vez (o serviço de push fora do ar), fica para a próxima abertura.
      const subscription = await device
        .currentSubscription(config, { expired })
        .catch(() => undefined);
      if (!current || subscription === undefined) return;
      if (subscription) await api.notifications.renewDevice(subscription);
      else await api.notifications.unsubscribeDevice();
      if (subscription && active) return;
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
