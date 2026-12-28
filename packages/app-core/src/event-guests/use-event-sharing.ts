'use client';

import { queryKeys } from '@missa/api-client';
import { guestInvitationRefusal, type MinistryEvent } from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useApi, useClock, useMessages } from '../platform/services';
import { describeInvitationRefusal } from './describe-refusal';

/** O evento ainda aceita convidados: nem cancelado, nem finalizado (BR62). */
export function useCanInviteTo(event: MinistryEvent): boolean {
  return guestInvitationRefusal(event, useClock()()) === null;
}

/**
 * Convidar pessoas a tocar num evento, para quem gerencia eventos (BR62). O link nasce ao abrir e
 * fica nesta tela: o servidor guarda só o hash do código e não o mostra de novo.
 */
export function useEventSharing(event: MinistryEvent) {
  const api = useApi();
  const t = useMessages();
  const queryClient = useQueryClient();
  const [opened, setOpened] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const queryKey = queryKeys.eventGuests(event.id);
  const query = useQuery({ queryKey, queryFn: () => api.guests.of(event.id), enabled: opened });

  const run = async (action: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setFailure(null);
    try {
      await action();
    } catch (error) {
      setFailure(describeInvitationRefusal(error, t));
    } finally {
      running.current = false;
      setPending(false);
      await queryClient.invalidateQueries({ queryKey });
    }
  };

  const createLink = () => run(async () => setCode((await api.guests.createLink(event.id)).code));

  return {
    code,
    failure,
    pending,
    guests: query.data?.guests ?? [],
    activeLinks: query.data?.activeLinks ?? 0,
    /** Ao abrir a tela de compartilhar: já com um link, o mesmo se ela abrir de novo. */
    open: () => {
      setOpened(true);
      if (code === null) void createLink();
    },
    createLink,
    stopLinks: () =>
      run(async () => {
        await api.guests.stopLinks(event.id);
        setCode(null);
      }),
    remove: (userId: string) => run(() => api.guests.remove(event.id, userId)),
  };
}
