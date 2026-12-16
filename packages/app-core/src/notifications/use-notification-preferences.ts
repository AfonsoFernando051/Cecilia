'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import type { NotificationPreferences } from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useApi, useMessages } from '../platform/services';

/** Onde está o último salvamento: nenhum ainda, a caminho, gravado ou recusado. */
export type PreferencesSaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

/**
 * Se cada aviso sai e quando, para a conta inteira (BR44). Cada escolha vale na hora e é salva
 * em seguida; se o servidor recusar, a tela volta ao que ele tem gravado e diz o porquê.
 *
 * Um salvamento por vez, sempre com a escolha mais nova (DEM-096): dois pedidos ao mesmo tempo
 * podem chegar ao servidor fora de ordem, e a tela mostraria uma escolha que ele não guardou.
 */
export function useNotificationPreferences() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const saved = useQuery({
    queryKey: queryKeys.notificationPreferences,
    queryFn: () => api.notifications.preferences(),
  });
  /** A escolha ainda não confirmada; sem ela, a tela mostra o que o servidor gravou. */
  const [chosen, setChosen] = useState<NotificationPreferences | null>(null);
  const [saveStatus, setSaveStatus] = useState<PreferencesSaveStatus>('idle');
  const waiting = useRef<NotificationPreferences | null>(null);
  const sending = useRef<Promise<void> | null>(null);

  /** Grava uma escolha e diz se o servidor a guardou. Erro que não é da API sobe. */
  const store = async (next: NotificationPreferences): Promise<'saved' | 'failed'> => {
    try {
      const stored = await api.notifications.changePreferences(next);
      queryClient.setQueryData(queryKeys.notificationPreferences, stored);
      return 'saved';
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      return 'failed';
    }
  };

  /** Envia a escolha que espera até não sobrar nenhuma; vale o resultado da última. */
  const sendWaiting = async (): Promise<void> => {
    let outcome: PreferencesSaveStatus = 'failed';
    try {
      // Uma leitura em andamento não pode trazer de volta o valor de antes.
      await queryClient.cancelQueries({ queryKey: queryKeys.notificationPreferences });
      for (let next = waiting.current; next !== null; next = waiting.current) {
        waiting.current = null;
        outcome = await store(next);
      }
    } finally {
      sending.current = null;
      setChosen(null);
      setSaveStatus(outcome);
    }
  };

  const change = (next: NotificationPreferences): Promise<void> => {
    waiting.current = next;
    setChosen(next);
    setSaveStatus('saving');
    sending.current ??= sendWaiting();
    return sending.current;
  };

  return {
    /** `null` enquanto não se sabe. */
    preferences: chosen ?? saved.data ?? null,
    /** A leitura falhou e não há o que mostrar. */
    unknown: saved.isError && saved.data === undefined,
    retry: () => void saved.refetch(),
    change,
    saveStatus,
    /** Por que a última escolha não foi salva. */
    error: saveStatus === 'failed' ? t.notifications.saveFailed : null,
  };
}
