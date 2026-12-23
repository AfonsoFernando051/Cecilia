'use client';

import { queryKeys } from '@missa/api-client';
import type { Ministry } from '@missa/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { describeInvitationError } from '../auth/messages';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';
import { useActiveMinistry } from './active-ministry';

/**
 * Um convite aberto: primeiro mostra o ministério e o papel, e só entra quando a pessoa confirma
 * (BR49). Ao entrar, o ministério passa a ser o espaço selecionado.
 */
export function useInvitation(onJoined: () => void) {
  const api = useApi();
  const t = useMessages();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
  const joining = useRef(false);
  const {
    mutate: ask,
    reset: forget,
    data: preview,
    variables: code,
    ...opening
  } = useMutation({ mutationFn: (value: string) => api.ministries.previewInvitation(value) });
  const {
    mutate: accept,
    reset: forgetAttempt,
    ...acceptance
  } = useMutation({
    mutationFn: (value: string) => api.ministries.acceptInvitation(value),
    onSuccess: (ministry) => enter(ministry),
    onSettled: () => {
      joining.current = false;
    },
  });

  const enter = async (ministry: Ministry) => {
    // Uma leitura pedida antes de entrar, e ainda a caminho, traria a lista sem este ministério.
    await queryClient.cancelQueries({ queryKey: queryKeys.ministries });
    await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
    select(ministry.id);
    onJoined();
  };

  const open = useCallback(
    (value: string) => {
      forgetAttempt();
      ask(value);
    },
    [ask, forgetAttempt],
  );

  const join = () => {
    if (!preview || code === undefined || joining.current) return;
    joining.current = true;
    if (!preview.alreadyMember) return accept(code);
    // Quem já participa só muda de espaço: não há o que aceitar. Pode ter entrado por outro
    // aparelho, e a lista daqui ainda não o saber.
    void enter(preview.ministry).finally(() => {
      joining.current = false;
    });
  };

  const error = acceptance.error ?? opening.error;
  return {
    /** O que o convite oferece; `null` até o servidor responder. */
    preview: preview ?? null,
    pending: opening.isPending || acceptance.isPending,
    error: error ? describeInvitationError(error, t) : null,
    open,
    join,
    /** "Agora não": nada muda, e o mesmo link pode ser aberto depois. */
    dismiss: () => {
      forgetAttempt();
      forget();
    },
  };
}

/** O convite de um link, aberto assim que houver uma sessão. */
export function useInvitationLink(code: string | null, onJoined: () => void) {
  const session = useSession();
  const { open, ...invitation } = useInvitation(onJoined);
  const opened = useRef<string | null>(null);

  const account = session.status === 'signed-in' ? session.user?.id : null;
  useEffect(() => {
    if (!code || !account) return;
    const attempt = `${account}:${code}`;
    if (opened.current === attempt) return;
    opened.current = attempt;
    open(code);
  }, [account, code, open]);

  return {
    ...invitation,
    status: session.status,
    retry: () => {
      if (code && account) open(code);
      else session.retry();
    },
  };
}
