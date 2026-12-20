import type { PushConfig } from '@missa/api-client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWebPushDevice } from './web-push-device';

/** Um octeto por letra, como a chave de verdade: `AQID` são 1, 2 e 3. */
const KEY = 'AQID';
const config: PushConfig = { channels: ['android'], webPushPublicKey: KEY };

interface FakeSubscription {
  readonly options: { readonly applicationServerKey: ArrayBuffer | null };
  readonly unsubscribe: () => Promise<boolean>;
  readonly toJSON: () => unknown;
}

function subscription(id: string, bytes: readonly number[] = [1, 2, 3]): FakeSubscription {
  return {
    options: { applicationServerKey: new Uint8Array(bytes).buffer },
    unsubscribe: vi.fn(async () => true),
    toJSON: () => ({
      endpoint: `https://push.example.test/${id}`,
      expirationTime: null,
      keys: { p256dh: `ponto-${id}`, auth: `segredo-${id}` },
    }),
  };
}

const addressOf = (id: string) => ({
  platform: 'web',
  endpoint: `https://push.example.test/${id}`,
  keys: { p256dh: `ponto-${id}`, auth: `segredo-${id}` },
});

/** O navegador: a permissão, a resposta da pessoa, o worker da web e a inscrição que ele guarda. */
function browser({
  permission = 'default',
  answer = 'granted',
  current = null,
  subscribe = async () => subscription('nova'),
  worker = true,
  shown = [],
  getNotifications = async () => shown,
}: {
  permission?: NotificationPermission;
  answer?: NotificationPermission;
  current?: FakeSubscription | null;
  subscribe?: (options: PushSubscriptionOptionsInit) => Promise<FakeSubscription>;
  /** `false`: o build não instalou o service worker, como no `next dev`. */
  worker?: boolean;
  /** As notificações ainda na tela. */
  shown?: readonly { close: () => void }[];
  getNotifications?: () => Promise<readonly { close: () => void }[]>;
} = {}) {
  const requestPermission = vi.fn(async () => {
    notification.permission = answer;
    return answer;
  });
  const notification = { permission, requestPermission };
  const pushManager = {
    getSubscription: vi.fn(async () => current),
    subscribe: vi.fn(subscribe),
  };
  const registration = { pushManager, getNotifications };
  const messages = new EventTarget();
  const register = vi.fn();
  vi.stubGlobal('Notification', notification);
  vi.stubGlobal('PushManager', vi.fn());
  vi.stubGlobal('navigator', {
    serviceWorker: Object.assign(messages, {
      register,
      getRegistration: async () => (worker ? registration : undefined),
      ready: worker ? Promise.resolve(registration) : new Promise(() => undefined),
    }),
  });
  const send = (data: unknown) => messages.dispatchEvent(new MessageEvent('message', { data }));
  return { requestPermission, pushManager, register, send };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createWebPushDevice (BR45, ADR-044)', () => {
  it('asks for the permission on the gesture and gives the subscription with the server key', async () => {
    const { requestPermission, pushManager, register } = browser();
    const device = createWebPushDevice();
    expect(device.platform).toBe('web');
    expect(device.refusal?.()).toBeNull();
    expect(requestPermission).not.toHaveBeenCalled();

    await expect(device.register(config)).resolves.toEqual({
      ok: true,
      subscription: addressOf('nova'),
    });

    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(pushManager.subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: KEY,
    });
    // O worker é o da entrada offline, registrado por ela: nunca um segundo.
    expect(register).not.toHaveBeenCalled();
  });

  it('asks before anything else, while the gesture of the person still counts', () => {
    const { requestPermission } = browser();

    void createWebPushDevice().register(config);

    expect(requestPermission).toHaveBeenCalledTimes(1);
  });

  it('replaces an old subscription, which the push service may have dropped', async () => {
    const old = subscription('antiga');
    browser({ permission: 'granted', current: old });

    const registration = await createWebPushDevice().register(config);

    expect(old.unsubscribe).toHaveBeenCalled();
    expect(registration).toEqual({ ok: true, subscription: addressOf('nova') });
  });

  it.each([
    ['closed', 'default', 'denied'],
    ['refused', 'denied', 'blocked'],
  ] as const)('tells a request that was %s', async (_case, answer, failure) => {
    const { pushManager } = browser({ answer });

    await expect(createWebPushDevice().register(config)).resolves.toEqual({ ok: false, failure });
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it('knows a blocked site without asking', async () => {
    const { requestPermission } = browser({ permission: 'denied' });
    const device = createWebPushDevice();

    expect(device.refusal?.()).toBe('blocked');
    await expect(device.register(config)).resolves.toEqual({ ok: false, failure: 'blocked' });
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it('knows a browser without notifications, like Safari on an iPhone', async () => {
    vi.stubGlobal('navigator', {});
    const device = createWebPushDevice();

    expect(device.refusal?.()).toBe('unsupported');
    await expect(device.register(config)).resolves.toEqual({ ok: false, failure: 'unsupported' });
    await expect(device.currentSubscription(config, { expired: false })).resolves.toBeNull();
    expect(device.onOpenEvent(() => undefined)).toBeTypeOf('function');
  });

  it('fails this time when the push service does not answer', async () => {
    browser({ subscribe: () => Promise.reject(new DOMException('push service', 'AbortError')) });

    await expect(createWebPushDevice().register(config)).resolves.toEqual({
      ok: false,
      failure: 'failed',
    });
  });

  it('fails, instead of waiting forever, without the service worker of the app', async () => {
    browser({ worker: false });

    await expect(createWebPushDevice().register(config)).resolves.toEqual({
      ok: false,
      failure: 'failed',
    });
  });

  it('renews the same subscription without asking', async () => {
    const { requestPermission, pushManager } = browser({
      permission: 'granted',
      current: subscription('atual'),
    });

    await expect(
      createWebPushDevice().currentSubscription(config, { expired: false }),
    ).resolves.toEqual(addressOf('atual'));
    expect(requestPermission).not.toHaveBeenCalled();
    expect(pushManager.subscribe).not.toHaveBeenCalled();
  });

  it('subscribes again when the server changed its key', async () => {
    const old = subscription('antiga', [9, 9, 9]);
    browser({ permission: 'granted', current: old });

    await expect(
      createWebPushDevice().currentSubscription(config, { expired: false }),
    ).resolves.toEqual(addressOf('nova'));
    expect(old.unsubscribe).toHaveBeenCalled();
  });

  it('subscribes again when the browser lost the subscription', async () => {
    browser({ permission: 'granted' });

    await expect(
      createWebPushDevice().currentSubscription(config, { expired: false }),
    ).resolves.toEqual(addressOf('nova'));
  });

  it.each(['default', 'denied'] as const)(
    'gives nothing to renew with the permission %s',
    async (permission) => {
      const { requestPermission } = browser({ permission, current: subscription('atual') });

      await expect(
        createWebPushDevice().currentSubscription(config, { expired: false }),
      ).resolves.toBeNull();
      expect(requestPermission).not.toHaveBeenCalled();
    },
  );

  it('subscribes again when the push service dropped the address the browser still has', async () => {
    const old = subscription('morta');
    browser({ permission: 'granted', current: old });

    await expect(
      createWebPushDevice().currentSubscription(config, { expired: true }),
    ).resolves.toEqual(addressOf('nova'));
    expect(old.unsubscribe).toHaveBeenCalled();
  });

  it('forgets the subscription and the reminders still on screen', async () => {
    const current = subscription('atual');
    const shown = [{ close: vi.fn() }, { close: vi.fn() }];
    browser({ permission: 'granted', current, shown });

    await createWebPushDevice().forget?.();

    expect(current.unsubscribe).toHaveBeenCalled();
    for (const reminder of shown) expect(reminder.close).toHaveBeenCalled();
  });

  it('forgets the subscription even when the browser never lists the reminders', async () => {
    const current = subscription('atual');
    browser({
      permission: 'granted',
      current,
      getNotifications: () => new Promise(() => undefined),
    });

    void createWebPushDevice().forget?.();

    await vi.waitFor(() => expect(current.unsubscribe).toHaveBeenCalled());
  });

  it.each(['default', 'denied'] as const)(
    'does not touch the push service of a browser whose permission is %s',
    async (permission) => {
      const getNotifications = vi.fn(async () => []);
      const { pushManager } = browser({ permission, getNotifications });

      await createWebPushDevice().forget?.();

      expect(getNotifications).not.toHaveBeenCalled();
      expect(pushManager.getSubscription).not.toHaveBeenCalled();
    },
  );

  it('has nothing to forget without the service worker', async () => {
    browser({ permission: 'granted', worker: false });

    await expect(createWebPushDevice().forget?.()).resolves.toBeUndefined();
  });

  it('opens the event the service worker asks for, until it is told to stop', () => {
    const { send } = browser();
    const opened: string[] = [];
    const stop = createWebPushDevice().onOpenEvent((eventId) => opened.push(eventId));

    send({ type: 'open-event', eventId: 'e1' });
    send({ type: 'open-event', eventId: 7 });
    send({ type: 'outra', eventId: 'e2' });
    send('texto');
    stop();
    send({ type: 'open-event', eventId: 'e3' });

    expect(opened).toEqual(['e1']);
  });
});
