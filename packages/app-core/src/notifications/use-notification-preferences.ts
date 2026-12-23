'use client';

import { queryKeys } from '@missa/api-client';
import type { NotificationPreferences, User } from '@missa/domain';
import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';

/** Onde está o último salvamento: nenhum ainda, a caminho, gravado ou recusado. */
export type PreferencesSaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

/** A escolha e a conta de quem a fez: ela nunca vale para a próxima conta do aparelho. */
interface Choice {
  readonly accountId: string | undefined;
  readonly preferences: NotificationPreferences;
}

const SAVING = ['save-notification-preferences'];

/**
 * Se cada aviso sai e quando, para a conta inteira (BR44). Cada escolha vale na hora e é salva
 * em seguida; se o servidor recusar, a tela volta ao que ele tem gravado e diz o porquê.
 *
 * Um salvamento por vez, na ordem das escolhas (DEM-096): dois pedidos ao mesmo tempo podem
 * chegar ao servidor fora de ordem, e a tela mostraria uma escolha que ele não guardou. A fila é
 * do app, não da tela: quem sai do Perfil e volta encontra a escolha que ainda está a caminho.
 */
export function useNotificationPreferences() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const accountId = useSession().user?.id;
  const queryKey = queryKeys.notificationPreferences;
  const stored = useQuery({ queryKey, queryFn: () => api.notifications.preferences() });

  const isCurrentAccount = (choice: Choice) =>
    queryClient.getQueryData<User | null>(queryKeys.me)?.id === choice.accountId;
  const save = useMutation({
    mutationKey: SAVING,
    scope: { id: 'notification-preferences' },
    mutationFn: async (choice: Choice) => {
      if (!isCurrentAccount(choice)) return;
      // Uma leitura em andamento não pode trazer de volta o valor de antes.
      await queryClient.cancelQueries({ queryKey });
      const kept = await api.notifications.changePreferences(choice.preferences);
      if (isCurrentAccount(choice)) queryClient.setQueryData(queryKey, kept);
    },
    // A resposta pode ter se perdido depois de o servidor gravar: só ele sabe o que vale.
    onError: () => void queryClient.invalidateQueries({ queryKey }),
    gcTime: 0,
  });
  /** As escolhas ainda sem resposta, da mais antiga à mais nova. */
  const onTheWay = useMutationState({
    filters: { mutationKey: SAVING, status: 'pending' },
    select: ({ state }) => state.variables as Choice,
  }).filter((choice) => choice.accountId === accountId);
  const chosen = onTheWay.at(-1)?.preferences ?? null;
  const saveStatus = chosen ? 'saving' : outcomeOf(save, accountId);

  return {
    /** `null` enquanto não se sabe. */
    preferences: chosen ?? stored.data ?? null,
    /** A leitura falhou e não há o que mostrar. */
    unknown: stored.isError && stored.data === undefined,
    retry: () => void stored.refetch(),
    change: (preferences: NotificationPreferences) => save.mutate({ accountId, preferences }),
    saveStatus,
    /** Por que a última escolha não foi salva. */
    error: saveStatus === 'failed' ? t.notifications.saveFailed : null,
  };
}

/** Como terminou a última escolha feita nesta tela, por esta conta. */
function outcomeOf(
  save: { readonly status: string; readonly variables: Choice | undefined },
  accountId: string | undefined,
): PreferencesSaveStatus {
  if (save.variables?.accountId !== accountId) return 'idle';
  if (save.status === 'error') return 'failed';
  return save.status === 'success' ? 'saved' : 'idle';
}
