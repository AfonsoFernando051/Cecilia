'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import type { NotificationPreferences } from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';

/**
 * Se cada aviso sai e quando, para a conta inteira (BR44). Cada escolha vale na hora e é salva
 * em seguida; se o servidor recusar, a tela volta ao que estava salvo e diz o porquê.
 */
export function useNotificationPreferences() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const saved = useQuery({
    queryKey: queryKeys.notificationPreferences,
    queryFn: () => api.notifications.preferences(),
  });
  const [error, setError] = useState<string | null>(null);

  const change = async (next: NotificationPreferences): Promise<void> => {
    const previous = queryClient.getQueryData<NotificationPreferences>(
      queryKeys.notificationPreferences,
    );
    setError(null);
    queryClient.setQueryData(queryKeys.notificationPreferences, next);
    try {
      const stored = await api.notifications.changePreferences(next);
      queryClient.setQueryData(queryKeys.notificationPreferences, stored);
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      queryClient.setQueryData(queryKeys.notificationPreferences, previous);
      setError(t.notifications.saveFailed);
    }
  };

  return {
    /** `null` enquanto não se sabe. */
    preferences: saved.data ?? null,
    /** A leitura falhou e não há o que mostrar. */
    unknown: saved.isError && saved.data === undefined,
    retry: () => void saved.refetch(),
    change,
    error,
  };
}
