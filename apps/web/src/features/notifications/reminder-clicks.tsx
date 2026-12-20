'use client';

import { useDeviceReminderRenewal, usePushDevice } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Os avisos do servidor na web aberta (BR45): o clique numa notificação abre a tela do evento, que
 * confere a sessão e o acesso como sempre, e a abertura da web renova o navegador ativado nesta
 * sessão.
 */
export function ReminderClicks() {
  useDeviceReminderRenewal();
  const device = usePushDevice();
  const router = useRouter();
  useEffect(
    () => device?.onOpenEvent((eventId) => router.push(`/events/${encodeURIComponent(eventId)}`)),
    [device, router],
  );
  return null;
}
