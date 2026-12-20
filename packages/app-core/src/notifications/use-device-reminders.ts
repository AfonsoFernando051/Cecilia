'use client';

import { isApiError, queryKeys, type ApiError, type PushConfig } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  useApi,
  useMessages,
  usePushDevice,
  type PushDevice,
  type PushDeviceFailure,
} from '../platform/services';

export type DeviceRemindersState =
  /** A plataforma não tem notificações, ou o servidor não tem o serviço deste aparelho. */
  | 'unavailable'
  /** O navegador não tem notificações: nele, nunca vai dar para ativar. */
  | 'unsupported'
  | 'loading'
  /** A consulta falhou (sem rede, por exemplo) e não há como saber. */
  | 'unknown'
  | 'off'
  | 'on';

type Problem = PushDeviceFailure | 'push-unavailable';

interface DeviceStatus {
  /** Como o servidor envia a este aparelho; `null` sem o serviço de push dele. */
  readonly config: PushConfig | null;
  readonly active: boolean;
}

const UNAVAILABLE: DeviceStatus = { config: null, active: false };

/** O servidor envia a esta plataforma? O navegador se guia pela chave com que se inscreve. */
export const reaches = ({ channels, webPushPublicKey }: PushConfig, { platform }: PushDevice) =>
  platform === 'web' ? webPushPublicKey !== null : channels.includes(platform);

/**
 * Ativar e desativar os avisos neste aparelho ou navegador (BR45). A permissão do sistema só é
 * pedida pelo gesto da pessoa em `activate`; a ativação vale para esta sessão, e o servidor a
 * desfaz ao sair.
 */
export function useDeviceReminders() {
  const { notifications: texts } = useMessages();
  const api = useApi();
  const device = usePushDevice();
  const queryClient = useQueryClient();
  const status = useQuery({
    queryKey: queryKeys.pushDevice,
    enabled: device !== undefined,
    queryFn: async (): Promise<DeviceStatus> => {
      const config = await api.notifications.pushConfig();
      if (!device || !reaches(config, device)) return UNAVAILABLE;
      const { active } = await api.notifications.deviceStatus();
      return { config, active };
    },
  });
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const config = status.data?.config ?? null;
  const settle = (next: DeviceStatus) => queryClient.setQueryData(queryKeys.pushDevice, next);

  /** O que a recusa do servidor quer dizer para quem tocou. */
  const problemOf = (error: ApiError): Problem => {
    if (error.message !== 'push-unavailable') return 'failed';
    settle(UNAVAILABLE);
    return 'push-unavailable';
  };

  const run = async (change: () => Promise<Problem | null>) => {
    setPending(true);
    setProblem(null);
    try {
      setProblem(await change());
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      setProblem(problemOf(caught));
    } finally {
      setPending(false);
    }
  };

  const activate = () =>
    run(async () => {
      if (!device || !config) return null;
      const registration = await device.register(config);
      if (!registration.ok) return registration.failure;
      await api.notifications.subscribeDevice(registration.subscription);
      settle({ config, active: true });
      return null;
    });

  const deactivate = () =>
    run(async () => {
      await api.notifications.unsubscribeDevice();
      settle({ config, active: false });
      // O servidor já não envia; se o navegador falhar ou não responder, nada muda para a pessoa.
      void device?.forget?.().catch(() => undefined);
      return null;
    });

  const refusal = device?.refusal?.() ?? null;
  const state = stateOf(device !== undefined, status.data, status.isError, refusal);
  const explain = (reason: Problem) =>
    noticeOf(reason, device?.platform === 'web' ? texts.browser : texts.device);
  return {
    state,
    pending,
    activate,
    deactivate,
    /** Por que a última mudança não aconteceu. */
    notice: problem ? explain(problem) : null,
    /** O que já impede o navegador de ativar, antes de a pessoa tentar. */
    hint: !problem && state === 'off' && refusal ? explain(refusal) : null,
    /** Só quando o sistema não pergunta mais e a plataforma abre as configurações. */
    openSettings: problem === 'blocked' ? (device?.openSettings ?? null) : null,
  };
}

function stateOf(
  hasDevice: boolean,
  status: DeviceStatus | undefined,
  failed: boolean,
  refusal: PushDeviceFailure | null,
): DeviceRemindersState {
  if (!hasDevice) return 'unavailable';
  if (!status) return failed ? 'unknown' : 'loading';
  if (!status.config) return 'unavailable';
  if (refusal === 'unsupported') return 'unsupported';
  return status.active ? 'on' : 'off';
}

type DeviceTexts = ReturnType<typeof useMessages>['notifications']['device'];

function noticeOf(
  problem: Problem,
  texts: Pick<DeviceTexts, 'denied' | 'blocked' | 'unsupported' | 'unavailable' | 'failed'>,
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
