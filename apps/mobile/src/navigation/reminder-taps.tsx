import { useDeviceReminderRenewal, usePushDevice } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';

/**
 * Os avisos do servidor no app aberto (BR45): o toque num aviso abre a tela do evento, que confere
 * a participação como sempre, e a abertura renova o aparelho ativado nesta sessão. Fica depois das
 * rotas, para só navegar com elas montadas.
 */
export function ReminderTaps() {
  useDeviceReminderRenewal();
  const device = usePushDevice();
  const router = useRouter();
  useEffect(
    () => device?.onOpenEvent((eventId) => router.push(`/events/${eventId}`)),
    [device, router],
  );
  // A tela confere o papel: quem deixou de administrar vê que a área é restrita (BR85).
  useEffect(() => device?.onOpenAccounts?.(() => router.push('/users')), [device, router]);
  return null;
}
