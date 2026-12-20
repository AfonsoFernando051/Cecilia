import type { PushDevice, PushDeviceRegistration } from '@missa/app-core';
import type { Messages } from '@missa/i18n';
import {
  addNotificationResponseReceivedListener,
  AndroidImportance,
  clearLastNotificationResponseAsync,
  DEFAULT_ACTION_IDENTIFIER,
  getDevicePushTokenAsync,
  getLastNotificationResponseAsync,
  getPermissionsAsync,
  type NotificationResponse,
  requestPermissionsAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Linking } from 'react-native';

/** O canal que o servidor indica em cada aviso (`channel_id` no FCM, ADR-044). */
const REMINDER_CHANNEL = 'reminders';

interface ExpoPushDeviceDependencies {
  readonly os: 'android' | 'ios';
  /** O nome do canal aparece nas configurações de notificação do Android. */
  readonly messages: Messages;
}

/** O evento de um toque no aviso; `null` para outra ação ou outra notificação. */
function eventOf(response: NotificationResponse | null): string | null {
  if (!response || response.actionIdentifier !== DEFAULT_ACTION_IDENTIFIER) return null;
  const eventId: unknown = response.notification.request.content.data?.eventId;
  return typeof eventId === 'string' && eventId !== '' ? eventId : null;
}

/**
 * As notificações do aparelho pelo `expo-notifications`, com o token nativo do FCM ou do APNs
 * (`getDevicePushTokenAsync`), sem o serviço de push da Expo (ADR-044).
 */
export function createExpoPushDevice({ os, messages }: ExpoPushDeviceDependencies): PushDevice {
  // Com o app aberto, o aviso também aparece, sem som: a pessoa já está no app.
  setNotificationHandler({
    handleNotification: () =>
      Promise.resolve({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
  });

  // No Android 13 ou mais novo, o sistema só pergunta depois de o app ter um canal.
  const prepareChannel = () =>
    setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: messages.notifications.channelName,
      importance: AndroidImportance.HIGH,
    });

  const token = async (): Promise<string> => {
    const { data }: { data: unknown } = await getDevicePushTokenAsync();
    if (typeof data !== 'string') throw new TypeError('The device push token is not a string.');
    return data;
  };

  /** A permissão, pedindo ao sistema só se ele ainda pergunta. */
  const allow = async (): Promise<PushDeviceRegistration | null> => {
    const current = await getPermissionsAsync();
    if (current.granted) return null;
    if (!current.canAskAgain) return { ok: false, failure: 'blocked' };
    const answer = await requestPermissionsAsync();
    if (answer.granted) return null;
    return { ok: false, failure: answer.canAskAgain ? 'denied' : 'blocked' };
  };

  // O toque que abriu o app vale uma vez, para o primeiro ouvinte ainda ativo: a próxima abertura
  // não volta ao evento, e o React em desenvolvimento, que monta o efeito duas vezes, não o perde.
  let coldStart: Promise<string | null> | null = null;
  let coldStartClaimed = false;

  return {
    platform: os,
    async register() {
      await prepareChannel();
      const refused = await allow();
      if (refused) return refused;
      try {
        return { ok: true, subscription: { platform: os, token: await token() } };
      } catch {
        // Sem o Google Play ou sem o serviço de push: o aparelho não recebe avisos.
        return { ok: false, failure: 'unsupported' };
      }
    },
    async currentSubscription() {
      await prepareChannel();
      if (!(await getPermissionsAsync()).granted) return null;
      return { platform: os, token: await token() };
    },
    onOpenEvent(listener) {
      let active = true;
      const subscription = addNotificationResponseReceivedListener((response) => {
        const eventId = eventOf(response);
        if (eventId) listener(eventId);
      });
      coldStart ??= getLastNotificationResponseAsync().then(eventOf);
      void coldStart.then(async (eventId) => {
        if (!eventId || !active || coldStartClaimed) return;
        coldStartClaimed = true;
        await clearLastNotificationResponseAsync();
        listener(eventId);
      });
      return () => {
        active = false;
        subscription.remove();
      };
    },
    openSettings: () => Linking.openSettings(),
  };
}
