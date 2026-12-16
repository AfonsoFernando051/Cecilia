'use client';

import { isApiError, queryKeys, type ApiError } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages, usePushDevice, type PushDeviceFailure } from '../platform/services';

export type DeviceRemindersState =
  /** A plataforma não tem notificações, ou o servidor não tem o serviço deste aparelho. */
  | 'unavailable'
  | 'loading'
  /** A consulta falhou (sem rede, por exemplo) e não há como saber. */
  | 'unknown'
  | 'off'
  | 'on';

type Problem = PushDeviceFailure | 'push-unavailable' | 'failed';

interface DeviceStatus {
  readonly available: boolean;
  readonly active: boolean;
}

/**
 * Ativar e desativar os avisos neste aparelho (BR45). A permissão do sistema só é pedida pelo
 * gesto da pessoa em `activate`; a ativação vale para esta sessão, e o servidor a desfaz ao sair.
 */
export function useDeviceReminders() {
  const t = useMessages();
  const api = useApi();
  const device = usePushDevice();
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: queryKeys.pushDevice,
    enabled: device !== undefined,
    queryFn: async (): Promise<DeviceStatus> => {
      const { channels } = await api.notifications.pushConfig();
      const available = device !== undefined && channels.includes(device.platform);
      return { available, active: available && (await api.notifications.deviceActive()) };
    },
  });
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const settle = (next: DeviceStatus) => queryClient.setQueryData(queryKeys.pushDevice, next);

  /** O que a recusa do servidor quer dizer para quem tocou. */
  const refusal = (error: ApiError): Problem => {
    if (error.message !== 'push-unavailable') return 'failed';
    settle({ available: false, active: false });
    return 'push-unavailable';
  };

  const run = async (change: () => Promise<Problem | null>) => {
    setPending(true);
    setProblem(null);
    try {
      setProblem(await change());
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      setProblem(refusal(caught));
    } finally {
      setPending(false);
    }
  };

  const activate = () =>
    run(async () => {
      if (!device || !status.data?.available) return null;
      const registration = await device.register();
      if (!registration.ok) return registration.failure;
      await api.notifications.subscribeDevice({
        platform: device.platform,
        token: registration.token,
      });
      settle({ available: true, active: true });
      return null;
    });

  const deactivate = () =>
    run(async () => {
      await api.notifications.unsubscribeDevice();
      settle({ available: true, active: false });
      return null;
    });

  return {
    state: stateOf(device !== undefined, status.data, status.isError),
    pending,
    activate,
    deactivate,
    /** Por que a última mudança não aconteceu. */
    notice: problem ? noticeOf(problem, t.notifications.device) : null,
    /** Só quando o sistema não pergunta mais e a plataforma abre as configurações. */
    openSettings: problem === 'blocked' ? (device?.openSettings ?? null) : null,
  };
}

function stateOf(
  hasDevice: boolean,
  status: DeviceStatus | undefined,
  failed: boolean,
): DeviceRemindersState {
  if (!hasDevice) return 'unavailable';
  if (!status) return failed ? 'unknown' : 'loading';
  if (!status.available) return 'unavailable';
  return status.active ? 'on' : 'off';
}

function noticeOf(
  problem: Problem,
  texts: ReturnType<typeof useMessages>['notifications']['device'],
): string {
  switch (problem) {
    case 'denied':
      return texts.denied;
    case 'blocked':
      return texts.blocked;
    case 'unsupported':
      return texts.unsupported;
    case 'push-unavailable':
      return texts.unavailable;
    case 'failed':
      return texts.failed;
  }
}
