'use client';

import { queryKeys } from '@missa/api-client';
import type { SignupNoticePreferences } from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, useMessages } from '../platform/services';

/**
 * Por onde quem administra a plataforma sabe das contas novas (BR85), igual na web e no app. A
 * escolha vale na hora; se o servidor a recusar, a tela volta ao que ele tem e diz que não salvou.
 */
export function useSignupNotices() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const queryKey = queryKeys.signupNotices;
  const status = useQuery({ queryKey, queryFn: () => api.admin.signupNotices() });

  const save = useMutation({
    // Um salvamento por vez, na ordem dos toques: dois pedidos juntos podem chegar trocados.
    scope: { id: 'signup-notices' },
    mutationFn: (chosen: SignupNoticePreferences) => api.admin.changeSignupNotices(chosen),
    // A resposta pode ter se perdido depois de o servidor gravar: só ele sabe o que vale.
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });

  const change = (choice: Partial<SignupNoticePreferences>) => {
    // Do cache, e não da tela: o segundo toque parte do primeiro, mesmo antes de ela se redesenhar.
    const current = queryClient.getQueryData<SignupNoticePreferences>(queryKey);
    if (!current) return;
    const chosen = { ...current, ...choice };
    // Uma leitura em andamento não pode trazer de volta o valor de antes.
    void queryClient.cancelQueries({ queryKey });
    queryClient.setQueryData(queryKey, chosen);
    save.mutate(chosen);
  };

  return {
    status,
    preferences: status.data,
    change,
    failure: save.isError ? t.notifications.saveFailed : null,
  };
}
