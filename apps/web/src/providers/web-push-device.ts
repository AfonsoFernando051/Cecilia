import type { DeviceSubscription } from '@missa/api-client';
import type { PushDevice, PushDeviceRegistration } from '@missa/app-core';

/** Quanto esperar o service worker ficar pronto: um que não instala nunca ficaria. */
const WORKER_TIMEOUT_MS = 10_000;

const supported = () =>
  'serviceWorker' in navigator && 'PushManager' in globalThis && 'Notification' in globalThis;

function refusal(): 'blocked' | 'unsupported' | null {
  if (!supported()) return 'unsupported';
  return Notification.permission === 'denied' ? 'blocked' : null;
}

/** O worker da entrada offline, o único da web; quem o registra é o `OfflineShell`. */
async function appWorker(): Promise<ServiceWorkerRegistration> {
  const { serviceWorker } = navigator;
  if (!(await serviceWorker.getRegistration())) throw new Error('service-worker-missing');
  const timeout = new Promise<never>((_resolve, reject) => {
    setTimeout(() => reject(new Error('service-worker-timeout')), WORKER_TIMEOUT_MS);
  });
  return Promise.race([serviceWorker.ready, timeout]);
}

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

function addressOf(subscription: PushSubscription): DeviceSubscription {
  const { endpoint, keys } = subscription.toJSON();
  const { p256dh, auth } = keys ?? {};
  if (!isText(endpoint) || !isText(p256dh) || !isText(auth)) {
    throw new TypeError('The push subscription has no address or keys.');
  }
  return { platform: 'web', endpoint, keys: { p256dh, auth } };
}

/** A chave com que a inscrição foi feita, em base64url sem preenchimento, como o servidor a dá. */
function keyOf({ options }: PushSubscription): string | null {
  if (!options.applicationServerKey) return null;
  const bytes = new Uint8Array(options.applicationServerKey);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function replaceSubscription(
  { pushManager }: ServiceWorkerRegistration,
  old: PushSubscription | null,
  applicationServerKey: string,
): Promise<DeviceSubscription> {
  // Com outra chave, o navegador recusa a inscrição nova enquanto a antiga existe.
  await old?.unsubscribe();
  return addressOf(await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }));
}

async function closeReminders(worker: ServiceWorkerRegistration): Promise<void> {
  for (const reminder of await worker.getNotifications()) reminder.close();
}

async function unsubscribe({ pushManager }: ServiceWorkerRegistration): Promise<void> {
  await (await pushManager.getSubscription())?.unsubscribe();
}

const failure = (reason: 'denied' | 'blocked' | 'unsupported' | 'failed') =>
  ({ ok: false, failure: reason }) satisfies PushDeviceRegistration;

/** O evento que o service worker pede para abrir; `null` para qualquer outra mensagem. */
function eventOf(message: unknown): string | null {
  if (typeof message !== 'object' || message === null) return null;
  const { type, eventId } = message as Record<string, unknown>;
  return type === 'open-event' && isText(eventId) ? eventId : null;
}

/**
 * As notificações do navegador (Push API), com a chave pública do servidor e o service worker que
 * a web já tem (ADR-044). A página do site não pode abrir as configurações do navegador.
 */
export function createWebPushDevice(): PushDevice {
  return {
    platform: 'web',
    refusal,
    async register({ webPushPublicKey }) {
      const refused = refusal();
      if (refused) return failure(refused);
      // Antes de qualquer espera: o navegador só pergunta enquanto o gesto da pessoa vale.
      const answer = await Notification.requestPermission();
      if (answer !== 'granted') return failure(answer === 'denied' ? 'blocked' : 'denied');
      if (!webPushPublicKey) return failure('failed');
      try {
        const worker = await appWorker();
        // Sempre uma inscrição nova: o serviço de push pode ter encerrado a que o navegador tem.
        const old = await worker.pushManager.getSubscription();
        const subscription = await replaceSubscription(worker, old, webPushPublicKey);
        return { ok: true, subscription };
      } catch {
        // Sem rede, sem o worker ou com o serviço de push do navegador fora do ar ou desligado.
        return failure('failed');
      }
    },
    async currentSubscription({ webPushPublicKey }, { expired }) {
      if (!supported() || Notification.permission !== 'granted') return null;
      if (!webPushPublicKey) throw new Error('web-push-key-missing');
      const worker = await appWorker();
      const current = await worker.pushManager.getSubscription();
      return current && !expired && keyOf(current) === webPushPublicKey
        ? addressOf(current)
        : replaceSubscription(worker, current, webPushPublicKey);
    },
    async forget() {
      // Sem a permissão não há inscrição nem aviso: retirá-la já desfaz os dois.
      if (!supported() || Notification.permission !== 'granted') return;
      const worker = await navigator.serviceWorker.getRegistration();
      if (!worker) return;
      // Um não espera o outro: há navegador que nunca responde a um deles.
      await Promise.all([closeReminders(worker), unsubscribe(worker)]);
    },
    onOpenEvent(listener) {
      if (!supported()) return () => undefined;
      const { serviceWorker } = navigator;
      const onMessage = ({ data }: MessageEvent<unknown>) => {
        const eventId = eventOf(data);
        if (eventId) listener(eventId);
      };
      serviceWorker.addEventListener('message', onMessage);
      return () => serviceWorker.removeEventListener('message', onMessage);
    },
  };
}
